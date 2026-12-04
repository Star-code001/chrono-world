# Chrono World separate chat server

This is a standalone WebSocket server; GitHub Pages serves the game but cannot run this Node server. Deploy this `chat-server` directory to a Node hosting provider that supports persistent WebSocket connections, then connect the game to the server's secure `wss://` address.

## Configure and deploy

1. Create a Node service from this repository and set its **root directory** to `chat-server`.
2. Use `npm install` for install and `npm start` for the start command. The service listens on the hosting provider's `PORT`.
3. Set `CHAT_ALLOWED_ORIGINS` to the exact game origin, for example `https://star-code001.github.io` (no trailing slash). For multiple sites, separate origins with commas.
4. Deploy the service and check `https://YOUR-SERVER/health` returns `{"status":"ok","service":"chrono-world-chat"}`.
5. In Chrono World, open **Open chat**, enter the service's **wss://** URL (not the `/health` URL), and press **Connect**. The address is saved in that browser.

The chat is public and ephemeral: no login, history, or message storage. Names are user-provided, so they are not verified. Messages are limited to 240 characters and connections are rate-limited. Do not share personal information. For a public production game, add moderation, authentication, and stronger abuse protections before inviting others.

GitHub Pages itself cannot host this server process. The chat will stay disconnected until you deploy the separate service and enter its secure WebSocket address in the game.
