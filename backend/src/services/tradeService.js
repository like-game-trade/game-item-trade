// src/services/tradeService.js
// 交易领域服务：所有涉及「金币 + 库存 + 背包 + 交易记录」的写操作都在事务内完成，
// 且用 UPDLOCK/HOLDLOCK 行锁 + 带条件的 UPDATE 保证并发下不透支、不超卖。

const { withTransaction, sql } = require('../config/db');
const { HttpError } = require('../utils/respond');
const { toInt, toNumber, toText } = require('../utils/validate');

function today() {
    return new Date().toISOString().slice(0, 10);
}

async function lockItem(transaction, bind, itemId) {
    const result = await bind(transaction.request(), {
        id: { value: itemId, type: sql.Int }
    }).query('SELECT * FROM game_items WITH (UPDLOCK, HOLDLOCK) WHERE item_id = @id');
    return result.recordset[0] || null;
}

async function lockBackpackByName(transaction, bind, playerId, itemName) {
    const result = await bind(transaction.request(), {
        pid: { value: playerId, type: sql.Int },
        name: { value: itemName, type: sql.NVarChar(100) }
    }).query('SELECT * FROM player_backpack WITH (UPDLOCK, HOLDLOCK) WHERE player_id = @pid AND item_name = @name');
    return result.recordset[0] || null;
}

// 背包入库（有则叠加，无则新建），调用方必须已在事务内
async function addToBackpack(transaction, bind, playerId, itemName, categoryName, quantity) {
    const existing = await lockBackpackByName(transaction, bind, playerId, itemName);
    if (existing) {
        await bind(transaction.request(), {
            id: { value: existing.backpack_id, type: sql.Int },
            num: { value: quantity, type: sql.Int }
        }).query('UPDATE player_backpack SET quantity = quantity + @num WHERE backpack_id = @id');
        return;
    }
    await bind(transaction.request(), {
        pid: { value: playerId, type: sql.Int },
        name: { value: itemName, type: sql.NVarChar(100) },
        category: { value: categoryName, type: sql.NVarChar(50) },
        num: { value: quantity, type: sql.Int }
    }).query(`INSERT INTO player_backpack (player_id, item_name, category_name, quantity)
              VALUES (@pid, @name, @category, @num)`);
}

async function playerSnapshot(transaction, bind, playerId) {
    const items = await bind(transaction.request(), {
        id: { value: playerId, type: sql.Int }
    }).query(`SELECT * FROM game_items
              WHERE owner_id = @id AND owner_type = 'player'
              ORDER BY item_id DESC`);
    const backpack = await bind(transaction.request(), {
        id: { value: playerId, type: sql.Int }
    }).query(`SELECT * FROM player_backpack
              WHERE player_id = @id AND quantity > 0
              ORDER BY backpack_id DESC`);
    return { items: items.recordset, backpack: backpack.recordset };
}

// ========== 购买（玩家购买 / 管理员代售共用） ==========
async function purchase({ buyerId, itemId, quantity }) {
    const pid = toInt(buyerId, '玩家ID', { min: 1 });
    const iid = toInt(itemId, '道具ID', { min: 1 });
    const qty = toInt(quantity === undefined ? 1 : quantity, '购买数量', { min: 1, max: 9999 });

    return withTransaction(async (transaction, bind) => {
        const item = await lockItem(transaction, bind, iid);
        if (!item) throw new HttpError(404, '道具不存在');
        if (item.owner_type === 'player' && Number(item.owner_id) === pid) {
            throw new HttpError(400, '不能购买自己的道具');
        }
        if (Number(item.stock) < qty) {
            throw new HttpError(400, `库存不足，当前库存：${item.stock}`);
        }

        const buyerResult = await bind(transaction.request(), {
            id: { value: pid, type: sql.Int }
        }).query('SELECT * FROM players WITH (UPDLOCK, HOLDLOCK) WHERE player_id = @id');
        const buyer = buyerResult.recordset[0];
        if (!buyer) throw new HttpError(404, '玩家不存在');

        const total = Math.round(Number(item.price) * qty);
        if (Number(buyer.gold) < total) {
            throw new HttpError(400, `金币不足，需要 ${total}，当前 ${buyer.gold}`);
        }

        const payResult = await bind(transaction.request(), {
            id: { value: pid, type: sql.Int },
            total: { value: total, type: sql.Int }
        }).query('UPDATE players SET gold = gold - @total WHERE player_id = @id AND gold >= @total');
        if (payResult.rowsAffected[0] === 0) throw new HttpError(400, '金币不足');

        const stockResult = await bind(transaction.request(), {
            id: { value: iid, type: sql.Int },
            num: { value: qty, type: sql.Int }
        }).query('UPDATE game_items SET stock = stock - @num WHERE item_id = @id AND stock >= @num');
        if (stockResult.rowsAffected[0] === 0) throw new HttpError(400, '库存不足');

        if (item.owner_type === 'player' && item.owner_id) {
            await bind(transaction.request(), {
                id: { value: Number(item.owner_id), type: sql.Int },
                total: { value: total, type: sql.Int }
            }).query('UPDATE players SET gold = gold + @total WHERE player_id = @id');
        }

        await addToBackpack(transaction, bind, pid, item.item_name, item.category_name, qty);

        await bind(transaction.request(), {
            item_id: { value: iid, type: sql.Int },
            item_name: { value: item.item_name, type: sql.NVarChar(100) },
            buyer: { value: buyer.player_name, type: sql.NVarChar(20) },
            buyer_id: { value: pid, type: sql.Int },
            seller_type: { value: item.owner_type || 'admin', type: sql.NVarChar(20) },
            buyer_type: { value: 'player', type: sql.NVarChar(20) },
            sell_date: { value: today(), type: sql.Date },
            quantity: { value: qty, type: sql.Int },
            price: { value: Math.round(Number(item.price)), type: sql.Int },
            total_price: { value: total, type: sql.Int }
        }).query(`INSERT INTO trade_records
                  (item_id, item_name, buyer, buyer_id, seller_type, buyer_type, sell_date, quantity, price, total_price)
                  VALUES (@item_id, @item_name, @buyer, @buyer_id, @seller_type, @buyer_type, @sell_date, @quantity, @price, @total_price)`);

        const backpack = await bind(transaction.request(), {
            id: { value: pid, type: sql.Int }
        }).query('SELECT * FROM player_backpack WHERE player_id = @id AND quantity > 0 ORDER BY backpack_id DESC');

        return { newGold: Number(buyer.gold) - total, backpack: backpack.recordset };
    });
}

// ========== 从背包上架 ==========
async function sellFromBackpack({ playerId, backpackId, price, stock }) {
    const pid = toInt(playerId, '玩家ID', { min: 1 });
    const bid = toInt(backpackId, '背包ID', { min: 1 });
    const unitPrice = toNumber(price, '售价', { min: 1, max: 100000000 });
    const qty = toInt(stock, '上架数量', { min: 1, max: 9999 });

    return withTransaction(async (transaction, bind) => {
        const result = await bind(transaction.request(), {
            id: { value: bid, type: sql.Int },
            pid: { value: pid, type: sql.Int }
        }).query('SELECT * FROM player_backpack WITH (UPDLOCK, HOLDLOCK) WHERE backpack_id = @id AND player_id = @pid');
        const backpackItem = result.recordset[0];
        if (!backpackItem) throw new HttpError(404, '背包中没有该道具');
        if (Number(backpackItem.quantity) < qty) {
            throw new HttpError(400, `背包中「${backpackItem.item_name}」数量不足，当前只有 ${backpackItem.quantity} 个`);
        }

        await bind(transaction.request(), {
            id: { value: bid, type: sql.Int },
            num: { value: qty, type: sql.Int }
        }).query('UPDATE player_backpack SET quantity = quantity - @num WHERE backpack_id = @id');

        await bind(transaction.request(), {
            name: { value: backpackItem.item_name, type: sql.NVarChar(100) },
            seller: { value: `玩家_${pid}`, type: sql.NVarChar(50) },
            category: { value: backpackItem.category_name, type: sql.NVarChar(50) },
            price: { value: unitPrice, type: sql.Decimal(10, 2) },
            stock: { value: qty, type: sql.Int },
            owner: { value: pid, type: sql.Int }
        }).query(`INSERT INTO game_items (item_name, seller, category_name, price, stock, owner_id, owner_type, source_type)
                  VALUES (@name, @seller, @category, @price, @stock, @owner, 'player', 'player')`);

        return playerSnapshot(transaction, bind, pid);
    });
}

// ========== 取消上架（退回背包） ==========
async function unsell({ playerId, itemId }) {
    const pid = toInt(playerId, '玩家ID', { min: 1 });
    const iid = toInt(itemId, '道具ID', { min: 1 });

    return withTransaction(async (transaction, bind) => {
        const item = await lockItem(transaction, bind, iid);
        if (!item || item.owner_type !== 'player' || Number(item.owner_id) !== pid) {
            throw new HttpError(403, '无权操作该道具');
        }

        await addToBackpack(transaction, bind, pid, item.item_name, item.category_name, Number(item.stock));
        await bind(transaction.request(), { id: { value: iid, type: sql.Int } })
            .query('DELETE FROM restock_records WHERE item_id = @id');
        await bind(transaction.request(), { id: { value: iid, type: sql.Int } })
            .query('UPDATE trade_records SET item_id = NULL WHERE item_id = @id');
        await bind(transaction.request(), { id: { value: iid, type: sql.Int } })
            .query('DELETE FROM game_items WHERE item_id = @id');

        return playerSnapshot(transaction, bind, pid);
    });
}

// ========== 补货（从背包扣减，入库到商城） ==========
async function restock({ playerId, itemId, quantity }) {
    const pid = toInt(playerId, '玩家ID', { min: 1 });
    const iid = toInt(itemId, '道具ID', { min: 1 });
    const qty = toInt(quantity === undefined ? 1 : quantity, '补货数量', { min: 1, max: 9999 });

    return withTransaction(async (transaction, bind) => {
        const item = await lockItem(transaction, bind, iid);
        if (!item || item.owner_type !== 'player' || Number(item.owner_id) !== pid) {
            throw new HttpError(403, '无权操作该道具');
        }

        const backpackItem = await lockBackpackByName(transaction, bind, pid, item.item_name);
        if (!backpackItem || Number(backpackItem.quantity) < qty) {
            const available = backpackItem ? backpackItem.quantity : 0;
            throw new HttpError(400, `背包中「${item.item_name}」数量不足，当前只有 ${available} 个`);
        }

        await bind(transaction.request(), {
            id: { value: backpackItem.backpack_id, type: sql.Int },
            num: { value: qty, type: sql.Int }
        }).query('UPDATE player_backpack SET quantity = quantity - @num WHERE backpack_id = @id');

        await bind(transaction.request(), {
            id: { value: iid, type: sql.Int },
            num: { value: qty, type: sql.Int }
        }).query('UPDATE game_items SET stock = stock + @num WHERE item_id = @id');

        await bind(transaction.request(), {
            item_id: { value: iid, type: sql.Int },
            item_name: { value: item.item_name, type: sql.NVarChar(100) },
            restock_date: { value: today(), type: sql.Date },
            quantity: { value: qty, type: sql.Int }
        }).query(`INSERT INTO restock_records (item_id, item_name, restock_date, quantity, operator_type)
                  VALUES (@item_id, @item_name, @restock_date, @quantity, 'player')`);

        return playerSnapshot(transaction, bind, pid);
    });
}

// ========== 玩家编辑自己上架的道具 ==========
async function updatePlayerItem({ playerId, itemId, itemName, categoryName, price, stock }) {
    const pid = toInt(playerId, '玩家ID', { min: 1 });
    const iid = toInt(itemId, '道具ID', { min: 1 });
    const name = toText(itemName, '道具名称', { max: 100 });
    const category = toText(categoryName, '分类', { max: 50 });
    const unitPrice = toNumber(price, '售价', { min: 0, max: 100000000 });
    const qty = toInt(stock, '库存', { min: 0, max: 99999 });

    return withTransaction(async (transaction, bind) => {
        const item = await lockItem(transaction, bind, iid);
        if (!item || item.owner_type !== 'player' || Number(item.owner_id) !== pid) {
            throw new HttpError(403, '无权操作该道具');
        }
        await bind(transaction.request(), {
            id: { value: iid, type: sql.Int },
            name: { value: name, type: sql.NVarChar(100) },
            seller: { value: `玩家_${pid}`, type: sql.NVarChar(50) },
            category: { value: category, type: sql.NVarChar(50) },
            price: { value: unitPrice, type: sql.Decimal(10, 2) },
            stock: { value: qty, type: sql.Int }
        }).query(`UPDATE game_items
                  SET item_name = @name, seller = @seller, category_name = @category,
                      price = @price, stock = @stock
                  WHERE item_id = @id`);
        return playerSnapshot(transaction, bind, pid);
    });
}

// ========== 管理员注销玩家 ==========
async function deletePlayer(playerId) {
    const pid = toInt(playerId, '玩家ID', { min: 1 });

    return withTransaction(async (transaction, bind) => {
        const playerResult = await bind(transaction.request(), {
            id: { value: pid, type: sql.Int }
        }).query('SELECT * FROM players WHERE player_id = @id');
        const player = playerResult.recordset[0];
        if (!player) throw new HttpError(404, '玩家不存在');

        const items = await bind(transaction.request(), {
            id: { value: pid, type: sql.Int }
        }).query("SELECT item_id FROM game_items WHERE owner_id = @id AND owner_type = 'player'");

        for (const row of items.recordset) {
            await bind(transaction.request(), { id: { value: row.item_id, type: sql.Int } })
                .query('DELETE FROM restock_records WHERE item_id = @id');
            await bind(transaction.request(), { id: { value: row.item_id, type: sql.Int } })
                .query('UPDATE trade_records SET item_id = NULL WHERE item_id = @id');
        }

        await bind(transaction.request(), { id: { value: pid, type: sql.Int } })
            .query("DELETE FROM game_items WHERE owner_id = @id AND owner_type = 'player'");
        await bind(transaction.request(), { id: { value: pid, type: sql.Int } })
            .query('DELETE FROM player_backpack WHERE player_id = @id');
        await bind(transaction.request(), { id: { value: pid, type: sql.Int } })
            .query('DELETE FROM players WHERE player_id = @id');

        const all = await transaction.request()
            .query('SELECT player_id, player_account, player_name, gold, created_at FROM players ORDER BY player_id DESC');

        return { playerName: player.player_name, players: all.recordset };
    });
}

module.exports = {
    purchase,
    sellFromBackpack,
    unsell,
    restock,
    updatePlayerItem,
    deletePlayer,
    addToBackpack,
    lockItem,
    playerSnapshot
};
