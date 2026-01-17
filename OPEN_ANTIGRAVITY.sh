#!/bin/bash
# ============================================
# AntiBridge - Open Antigravity with CDP
# For Ubuntu/Linux
# ============================================

CDP_PORT=9000
HEALTH_PORT=8080
ANTIGRAVITY_PATH="C:\Users\lehie\AppData\Local\Programs\Antigravity\bin\antigravity"
MAX_WAIT=15  # seconds to wait for CDP

echo "╔════════════════════════════════════════════════════════════╗"
echo "║       AntiBridge - Antigravity CDP Launcher (Linux)        ║"
echo "╚════════════════════════════════════════════════════════════╝"
echo ""

# 0. Kill any process using health port (8080) to prevent conflicts
if ss -tulpn 2>/dev/null | grep -q ":$HEALTH_PORT"; then
    echo "⚠️  Port $HEALTH_PORT is in use (Health Check port)"
    echo "🔄 Killing process on port $HEALTH_PORT..."
    fuser -k $HEALTH_PORT/tcp 2>/dev/null || kill $(lsof -t -i:$HEALTH_PORT) 2>/dev/null
    sleep 1
    echo "✅ Port $HEALTH_PORT freed"
    echo ""
fi

# 1. Check if Antigravity is installed
if [ ! -f "$ANTIGRAVITY_PATH" ]; then
    echo "❌ Antigravity not found at: $ANTIGRAVITY_PATH"
    echo "   Please update ANTIGRAVITY_PATH in this script."
    exit 1
fi

# 2. Check if already running with CDP
if ss -tulpn 2>/dev/null | grep -q ":$CDP_PORT"; then
    echo "✅ CDP already listening on port $CDP_PORT"
    echo ""
    echo "🔗 Testing connection..."
    RESPONSE=$(curl -s "http://127.0.0.1:$CDP_PORT/json/version" 2>/dev/null)
    if [ -n "$RESPONSE" ]; then
        echo "✅ CDP Connection successful!"
        echo "$RESPONSE" | head -5
        exit 0
    fi
fi

# 3. Check if Antigravity is running WITHOUT CDP
if pgrep -f "antigravity" > /dev/null 2>&1; then
    echo "⚠️  Antigravity is running but CDP is NOT enabled."
    echo ""
    read -p "❓ Do you want to restart Antigravity with CDP? (y/n): " CONFIRM
    if [ "$CONFIRM" != "y" ] && [ "$CONFIRM" != "Y" ]; then
        echo "❌ Aborted. Please close Antigravity manually and run this script again."
        exit 1
    fi
    
    echo "🔄 Closing existing Antigravity instances..."
    pkill -f "antigravity" 2>/dev/null
    sleep 2
fi

# 4. Launch Antigravity with CDP
echo "🚀 Launching Antigravity with CDP on port $CDP_PORT..."
"$ANTIGRAVITY_PATH" --remote-debugging-port=$CDP_PORT &
ANTIGRAVITY_PID=$!
echo "   PID: $ANTIGRAVITY_PID"

# 5. Wait for CDP to become available
echo ""
echo "⏳ Waiting for CDP to start (max ${MAX_WAIT}s)..."
for i in $(seq 1 $MAX_WAIT); do
    sleep 1
    if curl -s "http://127.0.0.1:$CDP_PORT/json/version" > /dev/null 2>&1; then
        echo ""
        echo "╔════════════════════════════════════════════════════════════╗"
        echo "║              ✅ CDP Connection Successful!                 ║"
        echo "╠════════════════════════════════════════════════════════════╣"
        echo "║  🔌 CDP Endpoint: http://127.0.0.1:$CDP_PORT                  ║"
        echo "║  📡 WebSocket:    ws://127.0.0.1:$CDP_PORT                    ║"
        echo "╚════════════════════════════════════════════════════════════╝"
        echo ""
        echo "📋 CDP Info:"
        curl -s "http://127.0.0.1:$CDP_PORT/json/version" 2>/dev/null
        echo ""
        echo "📄 Available pages:"
        curl -s "http://127.0.0.1:$CDP_PORT/json" 2>/dev/null | grep -E '"title"|"url"' | head -10
        echo ""
        echo "✅ You can now start the Telegram bot: npm start"
        exit 0
    fi
    printf "."
done

# 6. Failed to connect
echo ""
echo "❌ Failed to connect to CDP after ${MAX_WAIT} seconds."
echo ""
echo "🔍 Troubleshooting:"
echo "   1. Check if Antigravity window opened"
echo "   2. Check port: ss -tulpn | grep $CDP_PORT"
echo "   3. Try manually: $ANTIGRAVITY_PATH --remote-debugging-port=$CDP_PORT"
exit 1
