# Cursor 企业版用量

读取 Cursor 企业版账号的个人用量额度，在 Paseo 中显示为用量百分比和对应的美元余额。

## 功能

Cursor 企业版账号不会从 Cursor 的周期用量接口返回 `planUsage`。本插件读取 Cursor 的用量汇总接口，并报告 `individualUsage.overall`，也就是个人额度：

- 已用百分比、剩余百分比和计费周期重置时间。
- 已用金额、剩余金额和额度上限。

该百分比是一个普通的用量窗口，可以在 Paseo 的用量区域固定，但插件不会自动固定。它新增一个独立的 Cursor 企业版来源，内置 Cursor 来源保持不变；其他 Cursor 套餐的账号仍显示常规的百分比分组。

## 工作方式

插件复用 Paseo 的 Cursor 凭据发现逻辑，从本机 Cursor 桌面数据库、`cursor-agent` 凭据文件或 macOS 钥匙串，或守护进程主机上的 `CURSOR_ACCESS_TOKEN` / `CURSOR_TOKEN` 环境变量读取访问令牌。它先调用 Cursor 的周期用量接口；账号没有返回套餐用量时，再调用用量汇总接口。

## 设置

需要 Paseo 0.19.3 或更高版本，并且守护进程主机上已有 Cursor 登录。没有登录界面，不会刷新或写入登录凭据。加密的 Cursor 令牌会被跳过。

## 数据访问与限制

令牌只会发送到 Cursor 的官方周期用量接口 `https://api2.cursor.sh` 和用量汇总接口 `https://cursor.com`。插件不会查询团队用量、不会联系其他主机，也不会把令牌存储到其他地方。它只报告个人额度，不包含团队按需用量。重置时间使用 Cursor 返回的周期结束时间，不假设固定为按月周期。
