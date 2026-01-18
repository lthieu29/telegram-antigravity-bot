# Telegram-Antigravity Bridge v2.2

> Chat với AI Agent của Antigravity IDE trực tiếp từ Telegram

## ✨ Features

- 🚀 **Streaming Response** - Cập nhật message real-time
- 📁 **Folder Picker** - Chọn project bằng inline buttons
- 📝 **Quick Commands** - `/fix`, `/explain`, `/test`, `/refactor`...
- 📚 **Documentation Generator** - Tự động tạo README, API docs, changelog, diagrams
- 📜 **Chat History** - Lưu và xem lại lịch sử chat
- 📎 **File Sharing** - Gửi file/ảnh để thêm vào context
- ❌ **Cancel Button** - Hủy request đang xử lý
- 📊 **Metrics** - Thống kê messages, response time
- 🏥 **Health Check** - HTTP endpoint để monitor
- 🔄 **Auto Reconnect** - Tự kết nối lại khi CDP disconnect
- 🛡️ **PM2 Support** - Auto-restart, startup on boot

## 📋 Requirements

- Node.js 18+
- Antigravity IDE
- Telegram Bot Token (từ [@BotFather](https://t.me/BotFather))

## 🚀 Quick Start

```bash
# Clone và cài đặt
git clone <repo>
cd telegram-antigravity-bot
npm install

# Cấu hình
cp .env.example .env
# Sửa .env với token và chat ID của bạn

# Chạy
npm start
```

## ⚙️ Configuration (.env)

```env
TELEGRAM_BOT_TOKEN=your_bot_token_here
ALLOWED_CHAT_ID=your_chat_id_here
ANTIGRAVITY_CDP_URL=http://127.0.0.1:9000
WORKSPACE_BASE_PATH=/home/user/projects
ANTIGRAVITY_PATH=/usr/bin/antigravity
HEALTH_PORT=8080
```

## 📱 Telegram Commands

| Command          | Description               |
| ---------------- | ------------------------- |
| `/start`         | Xem help                  |
| `/folders`       | Chọn project (buttons)    |
| `/open <folder>` | Mở Antigravity với folder |
| `/status`        | Trạng thái kết nối        |
| `/reconnect`     | Kết nối lại CDP           |
| `/history`       | Xem lịch sử chat          |
| `/clear`         | Xóa lịch sử               |
| `/context`       | Xem context hiện tại      |
| `/metrics`       | Xem thống kê              |
| `/logs`          | Xem debug logs            |

### Quick Commands

| Command            | Description        |
| ------------------ | ------------------ |
| `/fix [code]`      | Sửa lỗi code       |
| `/explain [code]`  | Giải thích code    |
| `/test [code]`     | Viết unit tests    |
| `/refactor [code]` | Refactor code      |
| `/optimize [code]` | Tối ưu hiệu suất   |
| `/docs [code]`     | Thêm documentation |
| `/review [code]`   | Code review        |
| `/security [code]` | Kiểm tra bảo mật   |

### 📚 Documentation Generator

| Command            | Description                    |
| ------------------ | ------------------------------ |
| `/readme`          | Tạo README.md cho project      |
| `/api_docs`        | Tạo API documentation          |
| `/changelog`       | Tạo CHANGELOG.md               |
| `/diagram`         | Tạo architecture diagrams      |
| `/project_summary` | Tóm tắt tổng quan project      |
| `/dochelp`         | Xem help documentation commands|

## 🛠️ Production (PM2)

```bash
# Cài PM2
npm install -g pm2

# Start
npm run pm2:start

# Logs
npm run pm2:logs

# Auto-start on boot
pm2 startup
pm2 save
```

## 🏥 Health Check

```bash
curl http://localhost:8080/health   # Bot status
curl http://localhost:8080/metrics  # Statistics
curl http://localhost:8080/ready    # CDP status
```

## 📁 Project Structure

```
telegram-antigravity-bot/
├── src/
│   ├── index.js          # Entry point
│   ├── telegram.js       # Telegram bot handler
│   ├── antigravity.js    # CDP connection
│   ├── launcher.js       # Open Antigravity
│   ├── commands.js       # Quick commands
│   ├── docs-generator.js # Documentation generator
│   ├── history.js        # Chat history
│   ├── markdown.js       # Format responses
│   ├── metrics.js        # Statistics
│   ├── health.js         # HTTP health server
│   ├── logger.js         # Logging
│   └── config.js         # Configuration
├── ecosystem.config.js   # PM2 config
├── package.json
└── .env
```

## 📄 License

MIT
