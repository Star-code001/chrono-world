(() => {
  const panel = document.querySelector('#chat-panel');
  const toggle = document.querySelector('#chat-toggle');
  const close = document.querySelector('#chat-close');
  const connectForm = document.querySelector('#chat-connect-form');
  const urlInput = document.querySelector('#chat-server-url');
  const status = document.querySelector('#chat-status');
  const list = document.querySelector('#chat-messages');
  const sendForm = document.querySelector('#chat-send-form');
  const textInput = document.querySelector('#chat-text');
  const sendButton = document.querySelector('#chat-send');
  let socket = null;

  try { urlInput.value = localStorage.getItem('chrono-chat-server') || ''; } catch (_) { /* storage may be disabled */ }

  function showPanel(open) {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  }
  toggle.addEventListener('click', () => showPanel(panel.hidden));
  close.addEventListener('click', () => showPanel(false));

  function setConnected(connected) {
    textInput.disabled = !connected;
    sendButton.disabled = !connected;
  }

  function addMessage(name, text, timestamp) {
    const item = document.createElement('li');
    const time = document.createElement('time');
    const date = new Date(Number(timestamp) || Date.now());
    time.textContent = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const who = document.createElement('strong');
    who.textContent = String(name).slice(0, 16) + ': ';
    item.append(time, who, document.createTextNode(String(text).slice(0, 240)));
    list.append(item);
    while (list.children.length > 80) list.firstElementChild.remove();
    list.scrollTop = list.scrollHeight;
  }

  connectForm.addEventListener('submit', event => {
    event.preventDefault();
    const address = urlInput.value.trim();
    let parsed;
    try { parsed = new URL(address); } catch (_) {
      status.textContent = 'Enter a valid secure WebSocket address (wss://…).';
      return;
    }
    if (parsed.protocol !== 'wss:' && !(parsed.protocol === 'ws:' && ['localhost', '127.0.0.1'].includes(parsed.hostname))) {
      status.textContent = 'Use wss:// for a secure hosted chat server.';
      return;
    }
    if (socket) socket.close();
    setConnected(false);
    status.textContent = 'Connecting to chat server…';
    try { localStorage.setItem('chrono-chat-server', address); } catch (_) { /* storage may be disabled */ }
    socket = new WebSocket(address);
    socket.addEventListener('open', () => { status.textContent = 'Connected. Chat is public.'; setConnected(true); });
    socket.addEventListener('message', event => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'message' && typeof data.name === 'string' && typeof data.text === 'string') addMessage(data.name, data.text, data.time);
        else if (data.type === 'system' && typeof data.text === 'string') addMessage('World', data.text, Date.now());
      } catch (_) { /* ignore malformed server data */ }
    });
    socket.addEventListener('error', () => { status.textContent = 'Could not reach that server. Check its address and deployment.'; });
    socket.addEventListener('close', () => { setConnected(false); if (status.textContent === 'Connected. Chat is public.') status.textContent = 'Disconnected from chat server.'; });
  });

  sendForm.addEventListener('submit', event => {
    event.preventDefault();
    const text = textInput.value.trim();
    if (!text || !socket || socket.readyState !== WebSocket.OPEN) return;
    const nameField = document.querySelector('#name');
    const name = (nameField?.value.trim() || 'Explorer').slice(0, 16);
    socket.send(JSON.stringify({ type: 'message', name, text: text.slice(0, 240) }));
    textInput.value = '';
    textInput.focus();
  });
})();
