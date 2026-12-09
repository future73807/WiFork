// protocol.js - 主进程与渲染进程共用的 IPC 通道名
// 禁止在其他文件里散落字符串，统一从这里引用

const CHANNELS = {
    ADAPTERS_LIST: 'adapters:list',
    RULES_GET: 'rules:get',
    RULES_SAVE: 'rules:save',
    ROUTES_LIST: 'routes:list',
    SPLIT_START: 'split:start',
    SPLIT_STOP: 'split:stop',
    SPLIT_STATUS: 'split:status',
    BACKUPS_LIST: 'backups:list',
    BACKUPS_CREATE: 'backups:create',
    BACKUPS_RESTORE: 'backups:restore',
    EMERGENCY_RESET: 'emergency:reset',
    PROBE_TARGETS: 'probe:targets',
    APP_IS_ADMIN: 'app:isAdmin',
    APP_RELAUNCH_ADMIN: 'app:relaunchAsAdmin',
    APP_GET_LOG: 'app:getLog',
    APP_QUIT: 'app:quit',
    STATE_CHANGED: 'state:changed',
    TRAY_MENU_ACTION: 'trayMenu:action',
    TRAY_MENU_HIDE: 'trayMenu:hide',
    TRAY_MENU_STATE: 'trayMenu:state'
};

const RULE_TYPES = ['ip', 'cidr', 'domain'];

const KIND_LABELS = {
    wired: '有线',
    wireless: '无线',
    virtual: '虚拟',
    loopback: '回环',
    bluetooth: '蓝牙',
    tunnel: '隧道',
    ppp: '拨号',
    system: '系统',
    other: '其他'
};

module.exports = { CHANNELS, RULE_TYPES, KIND_LABELS };
