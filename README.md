# 🤖 Telegram-Antigravity Bridge

Chat với Antigravity AI Agent thông qua Telegram Bot.

## Yêu cầu

- Node.js ≥ 18
- Antigravity IDE
- Telegram Bot Token

## Cài đặt

```bash
# 1. Cài dependencies
npm install

# 2. Cấu hình
cp .env.example .env
# Mở .env và điền TELEGRAM_BOT_TOKEN và ALLOWED_CHAT_ID
```

## Lấy thông tin cần thiết

1. **Telegram Bot Token**: Chat với [@BotFather](https://t.me/BotFather), gõ `/newbot` và làm theo hướng dẫn.
2. **Chat ID của bạn**: Chat với [@userinfobot](https://t.me/userinfobot) để lấy ID.

## Chạy

```bash
# 1. Mở Antigravity với debug mode
antigravity --remote-debugging-port=9000

# 2. Chạy bot (terminal khác)
npm start
```

## Commands trong Telegram

| Command      | Mô tả                   |
| ------------ | ----------------------- |
| `/start`     | Bắt đầu                 |
| `/status`    | Kiểm tra kết nối        |
| `/reconnect` | Kết nối lại Antigravity |

## Cấu trúc

```
src/
├── index.js        # Entry point
├── config.js       # Load .env
├── antigravity.js  # CDP bridge
└── telegram.js     # Bot handler
```

## License

MIT
