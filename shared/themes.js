'use strict';
/* The built-in theme presets (colours only, no logos). Each preset is one row:
     [id, name, accent, bg, panel, card, line, text, mut, options]
   bg = page, panel = side panels and pop-ups, card = cards, line = borders, text = main text, mut = muted text.
   Everything else (hover shades, scrollbars, chart lines, shadows) is worked out from these by shared/theme.js, so a
   preset is only seven colours. options: { font: 'dyslexia' } turns on wider spacing and a plainer font.
   The "inspired by" themes only borrow a general colour mood; they are not official and have no affiliation with the
   brands named. Every preset is checked for readable contrast by tests/theme.test.js. */
(function () {
  const GROUPS = [
    ['classic', 'Classic'],
    ['social', 'Social-inspired'],
    ['console', 'Games and retro'],
    ['access', 'Accessibility']
  ];
  const R = (group, rows) => rows.map(r => ({
    id: r[0], name: r[1], group, acc: r[2],
    t: { bg: r[3], panel: r[4], card: r[5], line: r[6], text: r[7], mut: r[8] },
    opt: r[9] || {}
  }));

  const THEMES = [].concat(
    R('classic', [
      ['dark',      'Dark',       '#9db7ff', '#0b0c0f', '#14161c', '#111318', '#1b1d23', '#e9eaed', '#6c707a'],
      ['light',     'Light',      '#3561db', '#f4f5f8', '#ffffff', '#ffffff', '#dfe2ea', '#181b24', '#596175'],
      ['onyx',      'Onyx',       '#d4d8e0', '#000000', '#0a0a0b', '#060607', '#1a1a1d', '#f1f1f3', '#7b7d85'],
      ['aqua',      'Aqua',       '#3fd8e8', '#061a1f', '#0a262d', '#082026', '#12383f', '#e3f6f8', '#6b9aa2'],
      ['midnight',  'Midnight',   '#8793ff', '#0a0e22', '#11173a', '#0e1330', '#1c2450', '#e6e9ff', '#7882b8'],
      ['forest',    'Forest',     '#6fcf8c', '#0b140f', '#12201a', '#0f1a14', '#1c3025', '#e6f1ea', '#6f8f7b'],
      ['sunset',    'Sunset',     '#ff9a62', '#1a0d12', '#26131a', '#200f16', '#3a1c26', '#ffeee6', '#a8828a'],
      ['ocean',     'Ocean',      '#4db8ff', '#07161f', '#0c2330', '#0a1d29', '#153447', '#e4f3fb', '#6c93aa'],
      ['lavender',  'Lavender',   '#b9a5ff', '#120e1c', '#1c1630', '#17122a', '#2a2145', '#eee9ff', '#8b80b3'],
      ['rose',      'Rose',       '#f59ac0', '#1a0d14', '#26131e', '#200f19', '#3a1c2d', '#ffe9f2', '#a8829a'],
      ['mocha',     'Mocha',      '#d8a76b', '#14100c', '#1f1812', '#1a140f', '#322720', '#f2e8dc', '#9a8878'],
      ['slate',     'Slate',      '#8fb4d9', '#14181d', '#1d232a', '#191e24', '#2b333c', '#e4e9ee', '#7d8996'],
      ['nord',      'Nord',       '#88c0d0', '#2e3440', '#3b4252', '#353c4a', '#4c566a', '#eceff4', '#9aa5bb'],
      ['dracula',   'Dracula',    '#bd93f9', '#282a36', '#343746', '#2f3140', '#44475a', '#f8f8f2', '#9aa3d1'],
      ['tokyo',     'Tokyo Night', '#7aa2f7', '#1a1b26', '#24283b', '#1f2335', '#2f3549', '#c0caf5', '#7f8bc4'],
      ['mauve',     'Mauve Mocha', '#cba6f7', '#1e1e2e', '#262637', '#232334', '#3a3b52', '#cdd6f4', '#8b92b8'],
      ['gruvbox',   'Gruvbox',    '#fabd2f', '#282828', '#3c3836', '#32302f', '#504945', '#ebdbb2', '#a89984'],
      ['solar',     'Solar Dark', '#2aa1c9', '#002b36', '#073642', '#04323d', '#164955', '#eee8d5', '#8fa2a2'],
      ['paper',     'Paper',      '#a85a14', '#f6f1e7', '#fbf8f1', '#fbf8f1', '#e2d9c6', '#2b2620', '#6e6350'],
      ['solarlt',   'Solar Light', '#1f6fa8', '#fdf6e3', '#f5eed7', '#f9f2dd', '#e0d9c0', '#073642', '#586e75'],
      ['mint',      'Mint Light', '#0a8f6a', '#eef7f3', '#ffffff', '#ffffff', '#d3e6de', '#10241c', '#506a5e'],
      ['blush',     'Blush Light', '#c2185b', '#fbf1f4', '#ffffff', '#ffffff', '#efd6df', '#2a1018', '#7a5262']
    ]),
    R('social', [
      ['discord',   'Discord-inspired',   '#7983f5', '#1e1f22', '#2b2d31', '#313338', '#3f4147', '#f2f3f5', '#9aa1ab'],
      ['reddit',    'Reddit-inspired',    '#ff5a1f', '#0b1416', '#1a282d', '#131f23', '#2a3c42', '#d7dadc', '#8a8c8e'],
      ['x',         'X-inspired',         '#1d9bf0', '#000000', '#16181c', '#0a0b0d', '#2f3336', '#e7e9ea', '#71767b'],
      ['bluesky',   'Bluesky-inspired',   '#208bfe', '#10161f', '#1b2431', '#161e29', '#2a3a4e', '#f1f3f5', '#8d9db0'],
      ['bskylt',    'Bluesky Light',      '#0a6ee6', '#eef3f9', '#ffffff', '#ffffff', '#d5dfeb', '#0b0f14', '#52677d'],
      ['facebook',  'Facebook-inspired',  '#2d88ff', '#18191a', '#242526', '#202123', '#3e4042', '#e4e6eb', '#b0b3b8'],
      ['fblight',   'Facebook Light',     '#1877f2', '#f0f2f5', '#ffffff', '#ffffff', '#ced0d4', '#050505', '#5d6065'],
      ['instagram', 'Instagram-inspired', '#e1306c', '#000000', '#121212', '#0c0c0c', '#262626', '#f5f5f5', '#a8a8a8'],
      ['telegram',  'Telegram-inspired',  '#2aabee', '#17212b', '#1f2c3a', '#1b2735', '#2b3b4d', '#f5f5f5', '#8396a8'],
      ['whatsapp',  'WhatsApp-inspired',  '#25d366', '#0b141a', '#202c33', '#111b21', '#2a3942', '#e9edef', '#8696a0'],
      ['youtube',   'YouTube-inspired',   '#ff4040', '#0f0f0f', '#212121', '#181818', '#303030', '#f1f1f1', '#aaaaaa'],
      ['twitch',    'Twitch-inspired',    '#a970ff', '#0e0e10', '#18181b', '#1f1f23', '#2f2f35', '#efeff1', '#adadb8'],
      ['spotify',   'Spotify-inspired',   '#1ed760', '#121212', '#181818', '#1a1a1a', '#282828', '#ffffff', '#b3b3b3'],
      ['linkedin',  'LinkedIn-inspired',  '#0a66c2', '#f3f2ef', '#ffffff', '#ffffff', '#e0dfdc', '#191919', '#5f5f5f'],
      ['snap',      'Snapchat-inspired',  '#fffc00', '#000000', '#111111', '#0b0b0b', '#262626', '#ffffff', '#9a9a9a'],
      ['pinterest', 'Pinterest-inspired', '#cc0020', '#ffffff', '#f7f7f7', '#f2f2f2', '#dddddd', '#111111', '#5f5f5f'],
      ['tiktok',    'TikTok-inspired',    '#fe2c55', '#010101', '#161823', '#0f111a', '#2a2d3e', '#ffffff', '#8a8b91'],
      ['tumblr',    'Tumblr-inspired',    '#00b8ff', '#001935', '#0b2a50', '#05224a', '#173b66', '#ffffff', '#8aa5c4'],
      ['slack',     'Slack-inspired',     '#36c5f0', '#19171d', '#232129', '#1e1c23', '#35323c', '#d1d2d3', '#9a98a1'],
      ['mastodon',  'Mastodon-inspired',  '#8c8dff', '#191b22', '#282c37', '#212430', '#393f4f', '#d9e1e8', '#9baec8'],
      ['threads',   'Threads-inspired',   '#f3f5f7', '#101010', '#181818', '#141414', '#2d2d2d', '#f3f5f7', '#8a8a8a'],
      ['steam',     'Steam-inspired',     '#66c0f4', '#171a21', '#1b2838', '#16202d', '#2a475e', '#c7d5e0', '#8f98a0'],
      ['ghdark',    'GitHub-inspired Dark', '#58a6ff', '#0d1117', '#161b22', '#12171e', '#30363d', '#e6edf3', '#8b949e'],
      ['ghlight',   'GitHub-inspired Light', '#0969da', '#ffffff', '#f6f8fa', '#ffffff', '#d0d7de', '#1f2328', '#59636e'],
      ['notion',    'Notion-inspired',    '#2383e2', '#ffffff', '#f7f6f3', '#fbfbfa', '#e9e9e7', '#37352f', '#6f6e69']
    ]),
    R('console', [
      ['ps',        'PlayStation-inspired',  '#3a9bff', '#050b1e', '#0c1a40', '#091433', '#16296b', '#eaf1ff', '#8196cc'],
      ['ps5',       'PS5 White',             '#0070d1', '#eef1f6', '#ffffff', '#ffffff', '#d3d9e6', '#0a1233', '#515c85'],
      ['xbox',      'Xbox-inspired',         '#6fd13a', '#0b0f0b', '#151d15', '#101710', '#223022', '#eaf5ea', '#7c967c'],
      ['switch',    'Switch Red',            '#ff4554', '#1c1c1e', '#2b2b2e', '#252527', '#3a3a3e', '#f2f2f2', '#9c9ca3'],
      ['switchblue', 'Switch Blue',          '#00c3e3', '#1c1c1e', '#2b2b2e', '#252527', '#3a3a3e', '#f2f2f2', '#9c9ca3'],
      ['switchlt',  'Switch Light',          '#e60012', '#ebebeb', '#fafafa', '#ffffff', '#d2d2d2', '#2d2d2d', '#5f5f5f'],
      ['neogeo',    'Neo Geo',               '#f2b705', '#0a0a0a', '#17140a', '#110f08', '#2e2810', '#f5ecd0', '#968b62'],
      ['gbdark',    'Game Boy Dark',         '#9bbc0f', '#0f380f', '#1a4a1a', '#154215', '#306230', '#9bbc0f', '#92b61c'],
      ['gblight',   'Game Boy',              '#0f380f', '#9bbc0f', '#8bac0f', '#8bac0f', '#306230', '#0f380f', '#17381a'],
      ['snes',      'SNES-inspired',         '#5b3d94', '#dedbe4', '#f1eff5', '#f1eff5', '#c3bfce', '#2a2733', '#5a5568'],
      ['nes',       'NES-inspired',          '#ff3b4f', '#2a2a2a', '#3a3a3a', '#333333', '#4d4d4d', '#e8e6e1', '#a3a09a'],
      ['genesis',   'Genesis-inspired',      '#2aa0f0', '#000000', '#0d0d0d', '#080808', '#222222', '#f2f2f2', '#8a8a8a'],
      ['c64',       'Commodore 64',          '#a8a0ff', '#352879', '#40318d', '#3a2d84', '#5a4cb0', '#e0dcff', '#aea7f2'],
      ['arcade',    'Arcade Neon',           '#ff2fd1', '#0a0414', '#150a28', '#10061f', '#2a1250', '#f4eaff', '#9a80c8'],
      ['terminal',  'Terminal Green',        '#33ff66', '#020a04', '#07140a', '#05100a', '#0f2a16', '#aef5bf', '#4fa46a']
    ]),
    R('access', [
      ['hcdark',    'High contrast (dark)',  '#ffff00', '#000000', '#000000', '#000000', '#a0a0a0', '#ffffff', '#d8d8d8'],
      ['hclight',   'High contrast (light)', '#0033cc', '#ffffff', '#ffffff', '#ffffff', '#555555', '#000000', '#333333'],
      ['hcamber',   'High contrast (amber)', '#ffb000', '#000000', '#0a0a0a', '#050505', '#8a6000', '#ffe6a8', '#d9b86a'],
      ['cbdark',    'Colour-blind safe (dark)',  '#ffa94d', '#10131a', '#1a1f2b', '#151a24', '#2d3446', '#eef1f7', '#8c96ad'],
      ['cblight',   'Colour-blind safe (light)', '#0072b2', '#f5f6f8', '#ffffff', '#ffffff', '#d6dae2', '#12151c', '#555d70'],
      ['tritan',    'Tritanopia safe',       '#ff7a90', '#121214', '#1c1c20', '#18181b', '#2e2e34', '#f0f0f3', '#8e8e98'],
      ['lowlight',  'Low light (warm, dim)', '#d98b4c', '#0f0a06', '#1a110b', '#150e09', '#2b1d12', '#e0b98c', '#a47f58'],
      ['dyscream',  'Dyslexia-friendly (cream)', '#1f5fa8', '#faf3e0', '#fffaf0', '#fffaf0', '#e5d9b8', '#2a2a2a', '#5a5444', { font: 'dyslexia' }],
      ['dysblue',   'Dyslexia-friendly (soft blue)', '#1f5fa8', '#e8f1f6', '#f6fafc', '#f6fafc', '#c5d8e3', '#1d2730', '#49606f', { font: 'dyslexia' }],
      ['dysdark',   'Dyslexia-friendly (dark)', '#f2c879', '#1b1b1f', '#26262b', '#212125', '#3a3a41', '#ececec', '#a6a6ae', { font: 'dyslexia' }],
      ['greydark',  'Greyscale (dark)',      '#cccccc', '#101010', '#1a1a1a', '#151515', '#2a2a2a', '#eeeeee', '#8a8a8a'],
      ['greylight', 'Greyscale (light)',     '#444444', '#f0f0f0', '#ffffff', '#ffffff', '#d4d4d4', '#1a1a1a', '#5c5c5c']
    ])
  );
  window.THEMES = { groups: GROUPS, list: THEMES };
})();
