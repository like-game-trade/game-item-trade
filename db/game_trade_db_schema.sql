/*
  游戏道具交易系统 —— SQL Server 建库脚本（由现有数据库 game_trade_db 反向生成）
  生成时间: 2026-12-01T11:40:35.602Z
  内容: 数据库 / 7 张表（含 IDENTITY、主键、唯一约束、默认值、CHECK、索引）/ 外键 / 可选测试账号
  用法: 在空的 SQL Server 实例上执行即可得到与当前运行环境一致的结构
*/

IF DB_ID(N'game_trade_db') IS NULL
BEGIN
    CREATE DATABASE [game_trade_db];
END
GO
USE [game_trade_db];
GO

-- ============================================================
-- admin
-- ============================================================
IF OBJECT_ID(N'admin', N'U') IS NULL
BEGIN
    CREATE TABLE [admin] (
    [id] int IDENTITY(1,1) NOT NULL CONSTRAINT [PK__admin__3213E83F7F60ED59] PRIMARY KEY,
    [admin_account] varchar(50) NOT NULL,
    [admin_pwd] varchar(255) NOT NULL,
    [admin_name] nvarchar(20) NOT NULL,
    [role] varchar(20) NOT NULL CONSTRAINT [DF__admin__role__21B6055D] DEFAULT ('admin')
    );
END
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UQ__admin__BDB95AC1023D5A04' AND object_id=OBJECT_ID(N'admin'))
    ALTER TABLE [admin] ADD CONSTRAINT [UQ__admin__BDB95AC1023D5A04] UNIQUE ([admin_account]);
GO

-- ============================================================
-- game_categories
-- ============================================================
IF OBJECT_ID(N'game_categories', N'U') IS NULL
BEGIN
    CREATE TABLE [game_categories] (
    [cate_id] int IDENTITY(1,1) NOT NULL CONSTRAINT [PK__game_cat__34EAD173060DEAE8] PRIMARY KEY,
    [cate_name] nvarchar(50) NOT NULL,
    [cate_desc] nvarchar(200) NULL
    );
END
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UQ__game_cat__0D2046E608EA5793' AND object_id=OBJECT_ID(N'game_categories'))
    ALTER TABLE [game_categories] ADD CONSTRAINT [UQ__game_cat__0D2046E608EA5793] UNIQUE ([cate_name]);
GO

-- ============================================================
-- game_items
-- ============================================================
IF OBJECT_ID(N'game_items', N'U') IS NULL
BEGIN
    CREATE TABLE [game_items] (
    [item_id] int IDENTITY(1,1) NOT NULL CONSTRAINT [PK__game_ite__52020FDD0CBAE877] PRIMARY KEY,
    [item_name] nvarchar(100) NOT NULL,
    [seller] nvarchar(50) NOT NULL,
    [category_name] nvarchar(50) NOT NULL,
    [price] decimal(10,2) NOT NULL,
    [stock] int NOT NULL,
    [owner_id] int NULL,
    [owner_type] varchar(20) NULL CONSTRAINT [DF__game_item__owner__2B3F6F97] DEFAULT ('admin'),
    [source_type] varchar(20) NULL CONSTRAINT [DF__game_item__sourc__33D4B598] DEFAULT ('admin'),
    CONSTRAINT [CK__game_item__price__0EA330E9] CHECK ([price]>=(0)),
    CONSTRAINT [CK__game_item__stock__0F975522] CHECK ([stock]>=(0))
    );
END
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'IX_game_items_owner' AND object_id=OBJECT_ID(N'game_items'))
    CREATE INDEX [IX_game_items_owner] ON [game_items] ([owner_id], [owner_type]);
GO

-- ============================================================
-- player_backpack
-- ============================================================
IF OBJECT_ID(N'player_backpack', N'U') IS NULL
BEGIN
    CREATE TABLE [player_backpack] (
    [backpack_id] int IDENTITY(1,1) NOT NULL CONSTRAINT [PK__player_b__D23BC35A36B12243] PRIMARY KEY,
    [player_id] int NOT NULL,
    [item_name] nvarchar(100) NOT NULL,
    [category_name] nvarchar(50) NOT NULL,
    [quantity] int NOT NULL CONSTRAINT [DF__player_ba__quant__38996AB5] DEFAULT ((0)),
    [created_at] datetime NULL CONSTRAINT [DF__player_ba__creat__3A81B327] DEFAULT (getdate()),
    CONSTRAINT [CK__player_ba__quant__398D8EEE] CHECK ([quantity]>=(0))
    );
END
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'IX_player_backpack_player_item' AND object_id=OBJECT_ID(N'player_backpack'))
    CREATE INDEX [IX_player_backpack_player_item] ON [player_backpack] ([player_id], [item_name]);
GO

-- ============================================================
-- players
-- ============================================================
IF OBJECT_ID(N'players', N'U') IS NULL
BEGIN
    CREATE TABLE [players] (
    [player_id] int IDENTITY(1,1) NOT NULL CONSTRAINT [PK__players__44DA120C24927208] PRIMARY KEY,
    [player_account] varchar(50) NOT NULL,
    [player_pwd] varchar(255) NOT NULL,
    [player_name] nvarchar(20) NOT NULL,
    [gold] int NOT NULL CONSTRAINT [DF__players__gold__29572725] DEFAULT ((10000)),
    [created_at] datetime NULL CONSTRAINT [DF__players__created__2A4B4B5E] DEFAULT (getdate()),
    CONSTRAINT [CK_players_gold_nonneg] CHECK ([gold]>=(0))
    );
END
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'UQ__players__58EF9F55276EDEB3' AND object_id=OBJECT_ID(N'players'))
    ALTER TABLE [players] ADD CONSTRAINT [UQ__players__58EF9F55276EDEB3] UNIQUE ([player_account]);
GO

-- ============================================================
-- restock_records
-- ============================================================
IF OBJECT_ID(N'restock_records', N'U') IS NULL
BEGIN
    CREATE TABLE [restock_records] (
    [restock_id] int IDENTITY(1,1) NOT NULL CONSTRAINT [PK__restock___4A6058B91A14E395] PRIMARY KEY,
    [item_id] int NOT NULL,
    [item_name] nvarchar(100) NOT NULL,
    [restock_date] date NOT NULL,
    [admin_id] int NULL,
    [created_at] datetime NULL CONSTRAINT [DF__restock_r__creat__1BFD2C07] DEFAULT (getdate()),
    [quantity] int NOT NULL CONSTRAINT [DF__restock_r__quant__20C1E124] DEFAULT ((1)),
    [operator_type] varchar(20) NULL
    );
END
GO

-- ============================================================
-- trade_records
-- ============================================================
IF OBJECT_ID(N'trade_records', N'U') IS NULL
BEGIN
    CREATE TABLE [trade_records] (
    [record_id] int IDENTITY(1,1) NOT NULL CONSTRAINT [PK__trade_re__BFCFB4DD1273C1CD] PRIMARY KEY,
    [item_id] int NULL,
    [item_name] nvarchar(100) NOT NULL,
    [buyer] nvarchar(50) NOT NULL,
    [sell_date] date NOT NULL,
    [created_at] datetime NULL CONSTRAINT [DF__trade_rec__creat__15502E78] DEFAULT (getdate()),
    [quantity] int NOT NULL CONSTRAINT [DF__trade_rec__quant__1FCDBCEB] DEFAULT ((1)),
    [seller_type] varchar(20) NULL,
    [buyer_type] varchar(20) NULL,
    [price] int NULL,
    [total_price] int NULL,
    [buyer_id] int NULL
    );
END
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'idx_trade_records_item_id' AND object_id=OBJECT_ID(N'trade_records'))
    CREATE INDEX [idx_trade_records_item_id] ON [trade_records] ([item_id]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name=N'IX_trade_records_buyer_id' AND object_id=OBJECT_ID(N'trade_records'))
    CREATE INDEX [IX_trade_records_buyer_id] ON [trade_records] ([buyer_id]);
GO

-- ============================================================
-- 外键
-- ============================================================
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK__player_ba__playe__3B75D760')
    ALTER TABLE [player_backpack] ADD CONSTRAINT [FK__player_ba__playe__3B75D760] FOREIGN KEY ([player_id]) REFERENCES [players] ([player_id]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK__restock_r__item___1CF15040')
    ALTER TABLE [restock_records] ADD CONSTRAINT [FK__restock_r__item___1CF15040] FOREIGN KEY ([item_id]) REFERENCES [game_items] ([item_id]);
GO
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name=N'FK__restock_r__admin__1DE57479')
    ALTER TABLE [restock_records] ADD CONSTRAINT [FK__restock_r__admin__1DE57479] FOREIGN KEY ([admin_id]) REFERENCES [admin] ([id]);
GO

-- ============================================================
-- 可选：重建后补回两个测试账号（不需要可删除本段）
-- ============================================================
IF NOT EXISTS (SELECT 1 FROM admin WHERE admin_account=N'admin12345')
    INSERT INTO admin (admin_account,admin_pwd,admin_name,role) VALUES (N'admin12345','$2b$10$KPCZx41yONxwdN.MNY.aLeTu/NqMMb2btTr/V0xFL9HFH/Oa87/EK',N'admin12345','admin');
GO
IF NOT EXISTS (SELECT 1 FROM players WHERE player_account=N'player12345')
    INSERT INTO players (player_account,player_pwd,player_name,gold) VALUES (N'player12345','$2b$10$ic49fuKQiCD/bDCkof.ArupthL1gljHb6amktm8e975p9DUYOoTKG',N'工具人一号',3002);
GO