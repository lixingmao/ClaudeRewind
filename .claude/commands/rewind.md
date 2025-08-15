# Claude Rewind Commands

## /rewind:status
显示备份系统状态

## /rewind:list [count]
列出最近的会话备份
- count: 显示数量（默认10）

## /rewind:restore <session_id>
恢复到指定会话
- session_id: 会话ID或"last"恢复最近的

## /rewind:backup
手动创建当前会话备份

## /rewind:delete <session_id>
删除指定的备份会话
- session_id: 要删除的会话ID

## /rewind:info <session_id>
显示指定会话的详细信息
- session_id: 会话ID或"last"查看最近的

示例：
- /rewind:status
- /rewind:list 5
- /rewind:restore last
- /rewind:restore 2024-01-15_14-30-45_a8b9
- /rewind:backup
- /rewind:delete 2024-01-15_14-30-45_a8b9
- /rewind:info last