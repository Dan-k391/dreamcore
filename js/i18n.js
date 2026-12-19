// Every on-screen string, in English and Simplified Chinese. t(key) gives one in the language in use; setLang('auto' | 'en' | 'zh')
// switches the page at once (auto: Chinese when the browser's first language is zh). An element with data-t="key" (index.html) takes
// its text from here; a place's name is keyed by its first zone id (js/places.js). Startup applies the saved language before the places are built.
const T = {
  en: {
    loading: 'starting up…', loadPlaces: 'building the places…', loadMaterials: 'preparing materials…',
    loadLighting: 'baking the lighting…', loadEffects: 'preparing rendering…', loadFrame: 'drawing the first frame…',
    loadError: 'dreamcore could not start', graphicsError: 'WebGL 2 could not start', contextLost: 'the graphics device stopped responding',
    retryAdvice: 'Try low quality and 720p, then retry.', graphicsAdvice: 'Enable hardware acceleration in your browser or try another browser with WebGL 2.',
    retry: 'retry',
    start: 'click to enter  ·  wasd walk  ·  mouse look  ·  space jump (hold to hop)  ·  shift run  ·  ctrl crouch  ·  c zoom  ·  e open  ·  m mute  ·  v noclip  ·  p settings  ·  f fps',
    free: "this window won't let the page capture the mouse, so mouse look stops at its edges — Q / E turn further · click to try again, or open the page in its own browser tab · p settings",
    settings: 'settings', sound: 'sound', mute: 'mute', music: 'music', quality: 'quality', low: 'low', medium: 'medium', high: 'high',
    resolution: 'resolution', native: 'native', showFps: 'show fps', vsync: 'vsync', language: 'language', auto: 'auto',
    found: 'places found', help: 'p settings · f fps · g position · click the view to play', every: 'every place found',
    open: 'e  ·  open', close: 'e  ·  close', call: 'e  ·  call the lift', floor: 'e  ·  %',
    bA: 'the backrooms', pH: 'the pool hall', pC: 'the flooded arcade', pN: 'the night hall', pG: 'the gallery pool', pV: 'the vaulted hall',
    hT: 'the hotel hallway', hV: 'the vestibule', hG: 'the long gallery', hL: 'the lift lobby', lC: 'the lift', lD: 'the west lift', cP: 'the cenote', dA: 'the oasis', sR: 'the arcade', mL: 'the mall', sP: 'the soft play',
    cN: 'the cinema', pK: 'the parking level', fD: 'the field', nL: 'the car park', sK: 'the terrace', lW: 'the laundromat',
    mT: 'the metro', gH: 'the glasshouse', pB: 'the great baths', sL: 'the sky lido', cT: 'the floodlit courts', lG: 'the sunken lounge',
  },
  zh: {
    loading: '正在启动…', loadPlaces: '正在构建场景…', loadMaterials: '正在准备材质…',
    loadLighting: '正在烘焙光照…', loadEffects: '正在准备渲染…', loadFrame: '正在绘制首帧…',
    loadError: '无法启动 dreamcore', graphicsError: '无法启动 WebGL 2', contextLost: '图形设备停止响应',
    retryAdvice: '请尝试选择低画质和 720p，再重试。', graphicsAdvice: '请开启浏览器的硬件加速，或换用支持 WebGL 2 的浏览器。',
    retry: '重试',
    start: '点击进入  ·  WASD 行走  ·  鼠标 环顾  ·  空格 跳跃（按住连跳）  ·  Shift 奔跑  ·  Ctrl 蹲下  ·  C 拉近  ·  E 开门  ·  M 静音  ·  V 穿墙  ·  P 设置  ·  F 帧率',
    free: '这个窗口不让页面锁定鼠标，视角转到窗口边缘就会停住 — 按 Q / E 继续转身 · 点击可再试一次，或在单独的浏览器标签页中打开 · P 设置',
    settings: '设置', sound: '音量', mute: '静音', music: '音乐', quality: '画质', low: '低', medium: '中', high: '高',
    resolution: '分辨率', native: '原生', showFps: '显示帧率', vsync: '垂直同步', language: '语言', auto: '自动',
    found: '已发现地点', help: 'P 设置 · F 帧率 · G 坐标 · 点击画面继续', every: '所有地点都已走遍',
    open: 'E  ·  开门', close: 'E  ·  关门', call: 'E  ·  呼叫电梯', floor: 'E  ·  %',
    bA: '后室', pH: '泳池大厅', pC: '积水拱廊', pN: '夜色大厅', pG: '画廊泳池', pV: '拱顶水厅',
    hT: '酒店走廊', hV: '前厅', hG: '长廊', hL: '电梯厅', lC: '电梯轿厢', lD: '西侧电梯轿厢', cP: '天然井', dA: '绿洲', sR: '沙漠拱廊', mL: '商场', sP: '淘气堡',
    cN: '电影院', pK: '停车层', fD: '山野', nL: '夜间停车场', sK: '云上露台', lW: '自助洗衣店',
    mT: '地铁站台', gH: '玻璃温室', pB: '大浴场', sL: '天空泳池', cT: '灯光球场', lG: '下沉客厅',
  },
};
let lang = 'en';
const t = k => T[lang][k];
function setLang(l) {
  lang = l === 'en' || l === 'zh' ? l : /^zh/i.test(navigator.languages?.[0] || navigator.language || '') ? 'zh' : 'en';
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  document.getElementById('p').setAttribute('aria-label', t('settings'));
}
export { t, setLang };
