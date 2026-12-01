// src/routes/player.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { executeQuery } = require('../config/db');

// ========== 玩家注册 ==========
router.post('/register', async (req, res) => {
    try {
        const { player_account, player_pwd, player_name } = req.body;
        if (!player_account || !player_pwd || !player_name) {
            return res.status(400).json({ code: 400, message: '所有字段均为必填项' });
        }

        const exist = await executeQuery(
            'SELECT * FROM players WHERE player_account = @account',
            { account: player_account }
        );
        if (exist.length > 0) {
            return res.status(409).json({ code: 409, message: '该账号已被注册' });
        }

        const salt = bcrypt.genSaltSync(10);
        const hashedPwd = bcrypt.hashSync(player_pwd, salt);

        await executeQuery(
            `INSERT INTO players (player_account, player_pwd, player_name, gold) 
             VALUES (@account, @pwd, @name, 10000)`,
            {
                account: player_account,
                pwd: hashedPwd,
                name: player_name
            }
        );

        res.json({ code: 200, message: '注册成功' });
    } catch (err) {
        console.error('注册失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// ========== 玩家登录 ==========
router.post('/login', async (req, res) => {
    try {
        const { player_account, player_pwd } = req.body;
        if (!player_account || !player_pwd) {
            return res.status(400).json({ code: 400, message: '账号和密码不能为空' });
        }

        const users = await executeQuery(
            'SELECT * FROM players WHERE player_account = @account',
            { account: player_account }
        );
        if (users.length === 0) {
            return res.json({ code: 401, message: '账号不存在' });
        }

        const player = users[0];
        const isMatch = bcrypt.compareSync(player_pwd, player.player_pwd);
        if (!isMatch) {
            return res.json({ code: 401, message: '密码错误' });
        }

        res.json({
            code: 200,
            message: '登录成功',
            data: {
                player_id: player.player_id,
                player_account: player.player_account,
                player_name: player.player_name,
                gold: player.gold
            }
        });
    } catch (err) {
        console.error('登录失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// ========== 获取玩家信息 ==========
// router.get('/info/:player_id', async (req, res) => {
//     try {
//         const { player_id } = req.params;
//         const players = await executeQuery(
//             'SELECT player_id, player_account, player_name, gold FROM players WHERE player_id = @id',
//             { id: parseInt(player_id) }
//         );
//         if (players.length === 0) {
//             return res.status(404).json({ code: 404, message: '玩家不存在' });
//         }
//         res.json({ code: 200, data: players[0] });
//     } catch (err) {
//         res.status(500).json({ code: 500, message: err.message });
//     }
// });

// ========== 玩家获取自己的交易记录 ==========
router.get('/my-trades/:player_id', async (req, res) => {
    try {
        const { player_id } = req.params;

        const players = await executeQuery(
            'SELECT player_name FROM players WHERE player_id = @id',
            { id: parseInt(player_id) }
        );

        //  玩家不存在时也返回 200 + 空数组
        if (players.length === 0) {
            console.log('玩家不存在，player_id =', player_id);
            return res.json({ code: 200, data: [] });
        }

        const playerName = players[0].player_name;

        const records = await executeQuery(
            `SELECT * FROM trade_records 
             WHERE buyer = @buyer 
             ORDER BY record_id DESC`,
            { buyer: playerName }
        );

        res.json({ code: 200, data: records || [] });
    } catch (err) {
        console.error('获取玩家交易记录失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// ========== 获取玩家自己的道具列表 ==========
router.get('/my-items/:player_id', async (req, res) => {
    try {
        const { player_id } = req.params;
        const items = await executeQuery(
            `SELECT * FROM game_items 
             WHERE owner_id = @id AND owner_type = 'player' 
             ORDER BY item_id DESC`,
            { id: parseInt(player_id) }
        );
        res.json({ code: 200, data: items });
    } catch (err) {
        console.error('获取玩家道具失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// ========== 玩家上架道具 ==========
router.post('/sell', async (req, res) => {
    try {
        const { player_id, item_name, category_name, price, stock } = req.body;
        if (!player_id || !item_name || !category_name || price === undefined || stock === undefined) {
            return res.status(400).json({ code: 400, message: '所有字段均为必填项' });
        }

        await executeQuery(
            `INSERT INTO game_items 
             (item_name, seller, category_name, price, stock, owner_id, owner_type) 
             VALUES (@name, @seller, @category, @price, @stock, @owner_id, 'player')`,
            {
                name: item_name,
                seller: `玩家_${player_id}`,
                category: category_name,
                price: parseFloat(price),
                stock: parseInt(stock),
                owner_id: parseInt(player_id)
            }
        );

        const items = await executeQuery(
            `SELECT * FROM game_items 
             WHERE owner_id = @id AND owner_type = 'player' 
             ORDER BY item_id DESC`,
            { id: parseInt(player_id) }
        );
        res.json({ code: 200, message: '上架成功', data: items });
    } catch (err) {
        console.error('上架失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// ========== 取消上架，退回背包 ==========
router.delete('/backpack/unsell/:item_id', async (req, res) => {
    try {
        const { item_id } = req.params;
        const { player_id } = req.body;

        // 查商品
        const items = await executeQuery(
            `SELECT * FROM game_items 
             WHERE item_id = @id AND owner_id = @owner_id AND owner_type = 'player'`,
            { id: parseInt(item_id), owner_id: parseInt(player_id) }
        );

        if (items.length === 0) {
            return res.status(403).json({ code: 403, message: '无权操作该道具' });
        }

        const item = items[0];

        // 退回背包（如果已有同款则叠加）
        const existBackpack = await executeQuery(
            `SELECT * FROM player_backpack 
             WHERE player_id = @player_id AND item_name = @name`,
            { player_id: parseInt(player_id), name: item.item_name }
        );

        if (existBackpack.length > 0) {
            await executeQuery(
                `UPDATE player_backpack SET quantity = quantity + @num 
                 WHERE backpack_id = @id`,
                { id: existBackpack[0].backpack_id, num: item.stock }
            );
        } else {
            await executeQuery(
                `INSERT INTO player_backpack (player_id, item_name, category_name, quantity) 
                 VALUES (@player_id, @name, @category, @num)`,
                {
                    player_id: parseInt(player_id),
                    name: item.item_name,
                    category: item.category_name,
                    num: item.stock
                }
            );
        }

        //  先删补货记录，再删道具
        await executeQuery(
            'DELETE FROM restock_records WHERE item_id = @id',
            { id: parseInt(item_id) }
        );

        // 从商城删除
        await executeQuery('DELETE FROM game_items WHERE item_id = @id', { id: parseInt(item_id) });

        // 返回最新数据
        const myBackpack = await executeQuery(
            `SELECT * FROM player_backpack 
             WHERE player_id = @id AND quantity > 0 
             ORDER BY backpack_id DESC`,
            { id: parseInt(player_id) }
        );

        const myItems = await executeQuery(
            `SELECT * FROM game_items 
             WHERE owner_id = @id AND owner_type = 'player' 
             ORDER BY item_id DESC`,
            { id: parseInt(player_id) }
        );

        res.json({
            code: 200,
            message: '已取消上架，道具已退回背包',
            data: { backpack: myBackpack, items: myItems }
        });
    } catch (err) {
        console.error('取消上架失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// ========== 玩家补货自己的道具（从背包扣减） ==========
router.put('/restock/:item_id', async (req, res) => {
    try {
        const { item_id } = req.params;
        const { player_id, quantity = 1 } = req.body;

        const num = parseInt(quantity);
        if (num < 1) {
            return res.status(400).json({ code: 400, message: '数量必须大于0' });
        }

        // 验证道具归属
        const items = await executeQuery(
            "SELECT * FROM game_items WHERE item_id = @id AND owner_id = @owner_id AND owner_type = 'player'",
            { id: parseInt(item_id), owner_id: parseInt(player_id) }
        );
        if (items.length === 0) {
            return res.status(403).json({ code: 403, message: '无权操作该道具' });
        }
        const item = items[0];

        //  检查背包里有没有同款
        const backpackItems = await executeQuery(
            `SELECT * FROM player_backpack 
             WHERE player_id = @player_id AND item_name = @name AND quantity > 0`,
            { player_id: parseInt(player_id), name: item.item_name }
        );

        if (backpackItems.length === 0) {
            return res.status(400).json({
                code: 400,
                message: `背包中没有「${item.item_name}」，无法补货`
            });
        }

        const backpackItem = backpackItems[0];

        //  检查背包数量是否足够
        if (backpackItem.quantity < num) {
            return res.status(400).json({
                code: 400,
                message: `背包中「${item.item_name}」数量不足，当前只有 ${backpackItem.quantity} 个`
            });
        }

        //  从背包扣减
        await executeQuery(
            `UPDATE player_backpack SET quantity = quantity - @num 
             WHERE backpack_id = @id`,
            { id: backpackItem.backpack_id, num: num }
        );

        // 商城库存增加
        await executeQuery(
            'UPDATE game_items SET stock = stock + @num WHERE item_id = @id',
            { id: parseInt(item_id), num: num }
        );

        // 记录补货日志
        const restockDate = new Date().toISOString().split('T')[0];
        await executeQuery(
            `INSERT INTO restock_records 
             (item_id, item_name, restock_date, quantity, operator_type) 
             VALUES (@item_id, @item_name, @restock_date, @quantity, 'player')`,
            {
                item_id: parseInt(item_id),
                item_name: item.item_name,
                restock_date: restockDate,
                quantity: num
            }
        );

        // 返回最新数据
        const myItems = await executeQuery(
            `SELECT * FROM game_items 
             WHERE owner_id = @id AND owner_type = 'player' 
             ORDER BY item_id DESC`,
            { id: parseInt(player_id) }
        );

        const myBackpack = await executeQuery(
            `SELECT * FROM player_backpack 
             WHERE player_id = @id AND quantity > 0 
             ORDER BY backpack_id DESC`,
            { id: parseInt(player_id) }
        );

        res.json({
            code: 200,
            message: `补货成功 ${num} 件`,
            data: { items: myItems, backpack: myBackpack }
        });
    } catch (err) {
        console.error('补货失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// ========== 获取所有可购买的道具（非自己，且有库存） ==========
router.get('/shop/:player_id', async (req, res) => {
    try {
        const { player_id } = req.params;
        const items = await executeQuery(
            `SELECT * FROM game_items 
             WHERE stock > 0 
             AND NOT (owner_id = @id AND owner_type = 'player')
             ORDER BY item_id DESC`,
            { id: parseInt(player_id) }
        );
        res.json({ code: 200, data: items });
    } catch (err) {
        console.error('获取商城列表失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// ========== 玩家购买道具 ==========
router.post('/buy', async (req, res) => {
    try {
        const { buyer_id, item_id, quantity = 1 } = req.body;
        if (!buyer_id || !item_id) {
            return res.status(400).json({ code: 400, message: '参数不完整' });
        }

        const num = parseInt(quantity);
        if (num < 1) {
            return res.status(400).json({ code: 400, message: '数量必须大于0' });
        }

        const items = await executeQuery(
            'SELECT * FROM game_items WHERE item_id = @id',
            { id: parseInt(item_id) }
        );
        if (items.length === 0) {
            return res.status(404).json({ code: 404, message: '道具不存在' });
        }
        const item = items[0];

        if (item.owner_id === parseInt(buyer_id) && item.owner_type === 'player') {
            return res.status(400).json({ code: 400, message: '不能购买自己的道具' });
        }

        if (item.stock < num) {
            return res.status(400).json({ code: 400, message: `库存不足，当前库存：${item.stock}` });
        }

        const buyers = await executeQuery(
            'SELECT * FROM players WHERE player_id = @id',
            { id: parseInt(buyer_id) }
        );
        if (buyers.length === 0) {
            return res.status(404).json({ code: 404, message: '玩家不存在' });
        }
        const buyer = buyers[0];

        const totalPrice = item.price * num;
        if (buyer.gold < totalPrice) {
            return res.status(400).json({ code: 400, message: `金币不足，需要 ${totalPrice}，当前 ${buyer.gold}` });
        }

        // 1. 扣买家金币
        await executeQuery(
            'UPDATE players SET gold = gold - @total WHERE player_id = @id',
            { id: parseInt(buyer_id), total: totalPrice }
        );

        // 2. 给卖家加金币（如果卖家是玩家）
        if (item.owner_type === 'player') {
            await executeQuery(
                'UPDATE players SET gold = gold + @total WHERE player_id = @id',
                { id: item.owner_id, total: totalPrice }
            );
        }

        // 3. 扣减商城库存
        await executeQuery(
            'UPDATE game_items SET stock = stock - @num WHERE item_id = @id',
            { id: parseInt(item_id), num: num }
        );

        //  给买家背包加道具（新增）
        const existBackpack = await executeQuery(
            `SELECT * FROM player_backpack 
             WHERE player_id = @player_id AND item_name = @name`,
            { player_id: parseInt(buyer_id), name: item.item_name }
        );

        if (existBackpack.length > 0) {
            await executeQuery(
                `UPDATE player_backpack SET quantity = quantity + @num 
                 WHERE backpack_id = @id`,
                { id: existBackpack[0].backpack_id, num: num }
            );
        } else {
            await executeQuery(
                `INSERT INTO player_backpack (player_id, item_name, category_name, quantity) 
                 VALUES (@player_id, @name, @category, @num)`,
                {
                    player_id: parseInt(buyer_id),
                    name: item.item_name,
                    category: item.category_name,
                    num: num
                }
            );
        }

        // 5. 记录交易
        const sellDate = new Date().toISOString().split('T')[0];
        await executeQuery(
            `INSERT INTO trade_records 
             (item_id, item_name, buyer, seller_type, buyer_type, sell_date, quantity, price, total_price) 
             VALUES (@item_id, @item_name, @buyer, @seller_type, @buyer_type, @sell_date, @quantity, @price, @total)`,
            {
                item_id: parseInt(item_id),
                item_name: item.item_name,
                buyer: buyer.player_name,
                seller_type: item.owner_type,
                buyer_type: 'player',
                sell_date: sellDate,
                quantity: num,
                price: item.price,
                total: totalPrice
            }
        );

        const records = await executeQuery('SELECT * FROM trade_records ORDER BY record_id DESC');
        const newGold = buyer.gold - totalPrice;
        res.json({
            code: 200,
            message: '购买成功',
            data: {
                records: records,
                newGold: newGold
            }
        });
    } catch (err) {
        console.error('购买失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// ========== 查看玩家背包 ==========
router.get('/backpack/:player_id', async (req, res) => {
    try {
        const { player_id } = req.params;
        const items = await executeQuery(
            `SELECT * FROM player_backpack 
             WHERE player_id = @id AND quantity > 0 
             ORDER BY backpack_id DESC`,
            { id: parseInt(player_id) }
        );
        res.json({ code: 200, data: items });
    } catch (err) {
        console.error('获取背包失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// ========== 从背包上架道具 ==========
router.post('/backpack/sell', async (req, res) => {
    try {
        const { player_id, backpack_id, price, stock } = req.body;

        if (!player_id || !backpack_id || price === undefined || stock === undefined) {
            return res.status(400).json({ code: 400, message: '参数不完整' });
        }

        if (parseFloat(price) < 1) {
            return res.status(400).json({ code: 400, message: '售价必须大于0' });
        }
        
        const num = parseInt(stock);
        if (num < 1) {
            return res.status(400).json({ code: 400, message: '上架数量必须大于0' });
        }

        // 查背包记录
        const backpackItems = await executeQuery(
            `SELECT * FROM player_backpack 
             WHERE backpack_id = @id AND player_id = @player_id`,
            { id: parseInt(backpack_id), player_id: parseInt(player_id) }
        );

        if (backpackItems.length === 0) {
            return res.status(404).json({ code: 404, message: '背包中没有该道具' });
        }

        const backpackItem = backpackItems[0];

        // 检查数量是否足够
        if (backpackItem.quantity < num) {
            return res.status(400).json({ 
                code: 400, 
                message: `背包中「${backpackItem.item_name}」数量不足，当前只有 ${backpackItem.quantity} 个` 
            });
        }

        // 扣减背包数量
        await executeQuery(
            `UPDATE player_backpack SET quantity = quantity - @num 
             WHERE backpack_id = @id`,
            { id: parseInt(backpack_id), num: num }
        );

        // 插入道具到商城（标记来源为背包）
        await executeQuery(
            `INSERT INTO game_items 
             (item_name, seller, category_name, price, stock, owner_id, owner_type, source_type) 
             VALUES (@name, @seller, @category, @price, @stock, @owner_id, 'player', 'player')`,
            {
                name: backpackItem.item_name,
                seller: `玩家_${player_id}`,
                category: backpackItem.category_name,
                price: parseFloat(price),
                stock: num,
                owner_id: parseInt(player_id)
            }
        );

        // 返回最新的背包和我的道具
        const myBackpack = await executeQuery(
            `SELECT * FROM player_backpack 
             WHERE player_id = @id AND quantity > 0 
             ORDER BY backpack_id DESC`,
            { id: parseInt(player_id) }
        );

        const myItems = await executeQuery(
            `SELECT * FROM game_items 
             WHERE owner_id = @id AND owner_type = 'player' 
             ORDER BY item_id DESC`,
            { id: parseInt(player_id) }
        );

        res.json({ 
            code: 200, 
            message: '上架成功', 
            data: { backpack: myBackpack, items: myItems } 
        });
    } catch (err) {
        console.error('背包上架失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

// ========== 取消上架，退回背包 ==========
router.delete('/backpack/unsell/:item_id', async (req, res) => {
    try {
        const { item_id } = req.params;
        const { player_id } = req.body;

        // 查商品
        const items = await executeQuery(
            `SELECT * FROM game_items 
             WHERE item_id = @id AND owner_id = @owner_id AND owner_type = 'player'`,
            { id: parseInt(item_id), owner_id: parseInt(player_id) }
        );

        if (items.length === 0) {
            return res.status(403).json({ code: 403, message: '无权操作该道具' });
        }

        const item = items[0];

        // 退回背包（如果已有同款则叠加）
        const existBackpack = await executeQuery(
            `SELECT * FROM player_backpack 
             WHERE player_id = @player_id AND item_name = @name`,
            { player_id: parseInt(player_id), name: item.item_name }
        );

        if (existBackpack.length > 0) {
            // 叠加
            await executeQuery(
                `UPDATE player_backpack SET quantity = quantity + @num 
                 WHERE backpack_id = @id`,
                { id: existBackpack[0].backpack_id, num: item.stock }
            );
        } else {
            // 新建
            await executeQuery(
                `INSERT INTO player_backpack (player_id, item_name, category_name, quantity) 
                 VALUES (@player_id, @name, @category, @num)`,
                {
                    player_id: parseInt(player_id),
                    name: item.item_name,
                    category: item.category_name,
                    num: item.stock
                }
            );
        }

        // 从商城删除
        await executeQuery('DELETE FROM game_items WHERE item_id = @id', { id: parseInt(item_id) });

        // 返回最新数据
        const myBackpack = await executeQuery(
            `SELECT * FROM player_backpack 
             WHERE player_id = @id AND quantity > 0 
             ORDER BY backpack_id DESC`,
            { id: parseInt(player_id) }
        );

        const myItems = await executeQuery(
            `SELECT * FROM game_items 
             WHERE owner_id = @id AND owner_type = 'player' 
             ORDER BY item_id DESC`,
            { id: parseInt(player_id) }
        );

        res.json({ 
            code: 200, 
            message: '已取消上架，道具已退回背包', 
            data: { backpack: myBackpack, items: myItems } 
        });
    } catch (err) {
        console.error('取消上架失败:', err);
        res.status(500).json({ code: 500, message: err.message });
    }
});

module.exports = router;