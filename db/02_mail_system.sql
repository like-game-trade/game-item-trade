-- ===================================================================
-- 02_mail_system.sql —— 玩家邮箱系统（新手大礼包）
-- 目标库：game_trade_db（SQL Server 2008 R2+）
-- 可重复执行：表/索引均有存在性保护
-- ===================================================================

-- 邮件主表
IF OBJECT_ID(N'dbo.player_mail', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.player_mail (
        mail_id      INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_player_mail PRIMARY KEY,
        player_id    INT NOT NULL,
        mail_title   NVARCHAR(100) NOT NULL,
        mail_content NVARCHAR(500) NULL,
        is_read      BIT NOT NULL CONSTRAINT DF_player_mail_is_read DEFAULT ((0)),
        is_claimed   BIT NOT NULL CONSTRAINT DF_player_mail_is_claimed DEFAULT ((0)),
        claimed_at   DATETIME NULL,
        created_at   DATETIME NOT NULL CONSTRAINT DF_player_mail_created_at DEFAULT (GETDATE()),
        CONSTRAINT FK_player_mail_players FOREIGN KEY (player_id)
            REFERENCES dbo.players (player_id) ON DELETE CASCADE
    );

    CREATE INDEX IX_player_mail_player ON dbo.player_mail (player_id, created_at DESC);
END
GO

-- 邮件附件表（一件物品一行，领取时整体入背包）
IF OBJECT_ID(N'dbo.mail_attachments', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.mail_attachments (
        attachment_id INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_mail_attachments PRIMARY KEY,
        mail_id       INT NOT NULL,
        item_name     NVARCHAR(100) NOT NULL,
        category_name NVARCHAR(50) NOT NULL,
        quantity      INT NOT NULL CONSTRAINT DF_mail_att_quantity DEFAULT ((1)),
        CONSTRAINT FK_mail_attachments_mail FOREIGN KEY (mail_id)
            REFERENCES dbo.player_mail (mail_id) ON DELETE CASCADE,
        CONSTRAINT CK_mail_att_quantity CHECK (quantity > 0)
    );

    CREATE INDEX IX_mail_attachments_mail ON dbo.mail_attachments (mail_id);
END
GO

-- ===================================================================
-- 可选：给「已存在的老玩家」补发新手大礼包（新注册玩家由后端自动发放，无需执行）
-- 需要补发时取消下面注释后整段执行，可重复执行不会重复补发
-- ===================================================================
-- INSERT INTO dbo.player_mail (player_id, mail_title, mail_content)
-- SELECT p.player_id, N'新手大礼包', N'欢迎玩家来到该系统，特此为您奉上新手大礼包一份'
-- FROM dbo.players p
-- WHERE NOT EXISTS (
--     SELECT 1 FROM dbo.player_mail m
--     WHERE m.player_id = p.player_id AND m.mail_title = N'新手大礼包'
-- );
-- GO
--
-- INSERT INTO dbo.mail_attachments (mail_id, item_name, category_name, quantity)
-- SELECT m.mail_id, v.item_name, v.category_name, v.quantity
-- FROM dbo.player_mail m
-- CROSS JOIN (VALUES
--     (N'新手护甲·帽子', N'装备', 1),
--     (N'新手护甲·靴子', N'装备', 1),
--     (N'新手护甲·护腿', N'装备', 1),
--     (N'新手护甲·胸甲', N'装备', 1),
--     (N'治疗药水',     N'消耗品', 3),
--     (N'新手短剑',     N'装备', 1)
-- ) AS v (item_name, category_name, quantity)
-- WHERE m.mail_title = N'新手大礼包'
--   AND NOT EXISTS (SELECT 1 FROM dbo.mail_attachments a WHERE a.mail_id = m.mail_id);
-- GO
