-- ===================================================================
-- 03_admin_mail.sql —— 邮件增加「发件人」字段（管理员发信）
-- 目标库：game_trade_db（SQL Server 2008 R2+）
-- 可重复执行
-- ===================================================================

IF COL_LENGTH('dbo.player_mail', 'sender_name') IS NULL
BEGIN
    ALTER TABLE dbo.player_mail
        ADD sender_name NVARCHAR(50) NOT NULL
            CONSTRAINT DF_player_mail_sender DEFAULT (N'系统管理员');
END
GO

-- 历史邮件统一显示为系统管理员
UPDATE dbo.player_mail
SET sender_name = N'系统管理员'
WHERE sender_name IS NULL OR sender_name = N'';
GO
