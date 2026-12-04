(() => {
  const MATERIALS = {
    wood: { label: 'Wood', price: 2 },
    stone: { label: 'Stone', price: 3 },
    fiber: { label: 'Fiber', price: 1 },
    ore: { label: 'Ore', price: 6 },
    berries: { label: 'Berries', price: 2 }
  };
  const TOOLS = {
    axe: { label: 'Sturdy axe', price: 25, description: 'Chop trees in 2 hits instead of 3.' },
    pickaxe: { label: 'Sturdy pickaxe', price: 35, description: 'Mine rocks in 3 hits instead of 4.' }
  };
  const STORAGE_KEY = 'chrono-world-local-inventory-v1';
  const emptyState = () => ({ coins: 0, materials: { wood: 0, stone: 0, fiber: 0, ore: 0, berries: 0 }, tools: { axe: false, pickaxe: false } });
  let state = emptyState();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      state.coins = Math.max(0, Number(saved.coins) || 0);
      for (const id of Object.keys(MATERIALS)) state.materials[id] = Math.max(0, Math.floor(Number(saved.materials?.[id]) || 0));
      for (const id of Object.keys(TOOLS)) state.tools[id] = saved.tools?.[id] === true;
    }
  } catch (_) { /* local storage can be disabled */ }

  const controls = document.querySelector('#resource-controls');
  const gatherPanel = document.querySelector('#gather-panel');
  const inventoryPanel = document.querySelector('#inventory-panel');
  const shopPanel = document.querySelector('#shop-panel');
  const inventoryList = document.querySelector('#inventory-list');
  const inventoryCoins = document.querySelector('#inventory-coins');
  const shopList = document.querySelector('#shop-list');
  const toolShop = document.querySelector('#tool-shop');
  const gatherMessage = document.querySelector('#gather-message');
  const shopMessage = document.querySelector('#shop-message');
  const hits = { tree: 0, rock: 0, bush: 0 };
  const lastHit = { tree: 0, rock: 0, bush: 0 };
  let lastGatherAt = 0;

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (_) { /* session still works without persistence */ }
  }
  function button(label, action, disabled = false) {
    const el = document.createElement('button'); el.type = 'button'; el.textContent = label; el.disabled = disabled; el.addEventListener('click', action); return el;
  }
  function render() {
    inventoryCoins.textContent = `Coins: ${state.coins}`;
    inventoryList.replaceChildren();
    for (const [id, material] of Object.entries(MATERIALS)) {
      const li = document.createElement('li'); li.textContent = `${material.label}: ${state.materials[id]}`; inventoryList.append(li);
    }
    shopList.replaceChildren();
    for (const [id, material] of Object.entries(MATERIALS)) {
      const row = document.createElement('div'); row.className = 'shop-row';
      const description = document.createElement('span'); description.textContent = `${material.label} ×${state.materials[id]} · ${material.price} coins each`;
      row.append(description, button(`Sell ${material.label}`, () => sell(id), state.materials[id] === 0)); shopList.append(row);
    }
    toolShop.replaceChildren();
    for (const [id, tool] of Object.entries(TOOLS)) {
      const row = document.createElement('div'); row.className = 'shop-row';
      const description = document.createElement('span'); description.textContent = `${tool.label} · ${tool.description}`;
      row.append(description, button(state.tools[id] ? 'Owned' : `Buy ${tool.price}`, () => buyTool(id), state.tools[id] || state.coins < tool.price)); toolShop.append(row);
    }
    document.querySelector('#sell-all').disabled = Object.values(state.materials).every(count => count === 0);
  }
  function sell(id) {
    const count = state.materials[id];
    if (!count) return;
    const earnings = count * MATERIALS[id].price;
    state.materials[id] = 0; state.coins += earnings; save(); render();
    shopMessage.textContent = `Sold ${count} ${MATERIALS[id].label} for ${earnings} coins.`;
  }
  document.querySelector('#sell-all').addEventListener('click', () => {
    let total = 0, sold = 0;
    for (const [id, material] of Object.entries(MATERIALS)) {
      const count = state.materials[id]; total += count * material.price; sold += count; state.materials[id] = 0;
    }
    if (!sold) { shopMessage.textContent = 'You have no materials to sell.'; return; }
    state.coins += total; save(); render(); shopMessage.textContent = `Sold ${sold} materials for ${total} coins.`;
  });
  function buyTool(id) {
    const tool = TOOLS[id];
    if (state.tools[id] || state.coins < tool.price) { shopMessage.textContent = 'You need more coins for that tool.'; return; }
    state.coins -= tool.price; state.tools[id] = true; save(); render();
    shopMessage.textContent = `${tool.label} purchased! It is ready to use.`;
  }

  function neededHits(type) {
    if (type === 'tree') return state.tools.axe ? 2 : 3;
    if (type === 'rock') return state.tools.pickaxe ? 3 : 4;
    return 2;
  }
  function progressText(type) {
    const target = neededHits(type);
    const el = document.querySelector(`#${type}-progress`);
    if (el) el.textContent = `${hits[type]}/${target} hits`;
  }
  function gather(type) {
    const now = Date.now();
    if (now - lastGatherAt < 300) return;
    lastGatherAt = now;
    if (now - lastHit[type] > 12000) hits[type] = 0;
    lastHit[type] = now;
    hits[type]++;
    if (hits[type] < neededHits(type)) {
      progressText(type);
      gatherMessage.textContent = `Hit ${type === 'tree' ? 'the tree' : type === 'rock' ? 'the rock' : 'the bush'} again (${hits[type]}/${neededHits(type)}).`;
      return;
    }
    hits[type] = 0; progressText(type);
    let rewards;
    if (type === 'tree') rewards = { wood: 2 + Math.floor(Math.random() * 2), fiber: Math.random() < .35 ? 1 : 0 };
    else if (type === 'rock') rewards = { stone: 2 + Math.floor(Math.random() * 2), ore: Math.random() < .25 ? 1 : 0 };
    else rewards = { fiber: 1 + Math.floor(Math.random() * 2), berries: Math.random() < .6 ? 1 : 0 };
    const gained = [];
    for (const [id, amount] of Object.entries(rewards)) if (amount > 0) { state.materials[id] += amount; gained.push(`${amount} ${MATERIALS[id].label.toLowerCase()}`); }
    save(); render();
    gatherMessage.textContent = `Collected ${gained.join(' and ')}!`;
  }
  document.querySelectorAll('[data-gather]').forEach(el => el.addEventListener('click', () => gather(el.dataset.gather)));
  document.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', () => { document.querySelector(`#${el.dataset.close}`).hidden = true; }));

  const inventoryToggle = document.querySelector('#inventory-toggle');
  const shopToggle = document.querySelector('#shop-toggle');
  inventoryToggle.addEventListener('click', () => {
    inventoryPanel.hidden = !inventoryPanel.hidden;
    inventoryToggle.setAttribute('aria-expanded', String(!inventoryPanel.hidden));
  });
  shopToggle.addEventListener('click', () => {
    shopPanel.hidden = !shopPanel.hidden;
    shopToggle.setAttribute('aria-expanded', String(!shopPanel.hidden));
  });
  document.querySelector('#join').addEventListener('click', () => {
    controls.hidden = false;
    gatherPanel.hidden = false;
  });
  render();
})();
