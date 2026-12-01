/* ============================================================
   游戏道具交易系统 —— 安全与完整性迁移脚本（幂等，可重复执行）
   作用：
   1) 玩家金币加 CHECK 约束，杜绝负余额
   2) trade_records 增加 buyer_id 并按姓名回填历史数据
   3) 补齐常用索引
   执行：sqlcmd -S localhost -U sa -P *** -d game_trade_db -i db/01_security_and_integrity.sql
   ============================================================ */

USE [game_trade_db];
GO

-- ---------- 1. 金币不能为负 ----------
UPDATE players SET gold = 0 WHERE gold < 0;
GO

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_players_gold_nonneg')
BEGIN
    ALTER TABLE players ADD CONSTRAINT CK_players_gold_nonneg CHECK (gold >= 0);
    PRINT '已添加约束 CK_players_gold_nonneg';
END
ELSE
    PRINT '约束 CK_players_gold_nonneg 已存在，跳过';
GO

-- ---------- 2. 交易记录增加 buyer_id ----------
IF COL_LENGTH('trade_records', 'buyer_id') IS NULL
BEGIN
    ALTER TABLE trade_records ADD buyer_id INT NULL;
    PRINT '已添加列 trade_records.buyer_id';
END
ELSE
    PRINT '列 trade_records.buyer_id 已存在，跳过';
GO

-- 按玩家姓名回填历史数据（重名时只填第一条匹配，剩余忽略）
UPDATE tr
SET tr.buyer_id = p.player_id
FROM trade_records tr
JOIN players p ON p.player_name = tr.buyer
WHERE tr.buyer_id IS NULL;
GO
PRINT '历史交易 buyer_id 回填完成';
GO

-- ---------- 3. 索引 ----------
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_player_backpack_player_item' AND object_id = OBJECT_ID('player_backpack'))
BEGIN
    CREATE INDEX IX_player_backpack_player_item ON player_backpack (player_id, item_name);
    PRINT '已创建索引 IX_player_backpack_player_item';
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_game_items_owner' AND object_id = OBJECT_ID('game_items'))
BEGIN
    CREATE INDEX IX_game_items_owner ON game_items (owner_id, owner_type);
    PRINT '已创建索引 IX_game_items_owner';
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_trade_records_buyer_id' AND object_id = OBJECT_ID('trade_records'))
BEGIN
    CREATE INDEX IX_trade_records_buyer_id ON trade_records (buyer_id);
    PRINT '已创建索引 IX_trade_records_buyer_id';
END
GO

PRINT '迁移脚本执行完成';
GO
