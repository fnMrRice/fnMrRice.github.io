"use strict";
// --- src/i18n.ts ---
"use strict";
function isObject(x) {
    return typeof x === 'object' && x !== null;
}
const locales = ['zh-CN', 'zh-TW', 'en', 'ja'];
const languages = {
    'zh-CN': '简体中文', 'zh-TW': '繁體中文', en: 'English', ja: '日本語'
};
function detectLanguage(preferences) {
    for (const value of preferences) {
        const parts = value.toLowerCase().split('-');
        if (parts[0] === 'zh') {
            if (parts.includes('hans'))
                return 'zh-CN';
            return parts.some(p => ['hant', 'tw', 'hk', 'mo'].includes(p)) ? 'zh-TW' : 'zh-CN';
        }
        if (parts[0] === 'en' || parts[0] === 'ja')
            return parts[0];
    }
    return 'en';
}
const english = {
    brand: 'Logic Games', home: 'Home', title: 'Classic Sudoku', category: 'Logic puzzle',
    intro: 'Place the digits 1 to 9 so each appears just once in every row, column and box.', play: 'Play now', language: 'Language', auto: 'Browser default', theme: 'Theme',
    appearance: 'Appearance', modeAuto: 'System', modeLight: 'Light', modeDark: 'Dark', modeCustom: 'Custom',
    defaultColor: 'Default color', lightDefault: 'Light palette', darkDefault: 'Dark palette', customColor: 'Custom',
    customBg: 'Background', customSurface: 'Surface', customInk: 'Text', customAccent: 'Accent',
    customSelected: 'Highlight', customGrid: 'Grid lines', resetColors: 'Reset',
    sage: 'Sage', teal: 'Teal', ocean: 'Ocean', indigo: 'Indigo', rose: 'Rose', amber: 'Amber', slate: 'Slate',
    help: 'How to play', settings: 'Settings', soundOn: 'Turn sound on', soundOff: 'Mute sounds',
    vibration: 'Vibration', on: 'On', off: 'Off',
    difficulty: 'Difficulty', easy: 'Easy', medium: 'Medium', hard: 'Hard',
    records: 'Records', standings: 'Best times', clearWin: 'Clear', aidedWin: 'Assisted',
    recordSettings: 'Record settings', autoAssist: 'Count Auto notes as assistance',
    assistRule: 'Viewing a hint always counts as assistance. Manual notes are free. Changes apply to future uses in both Sudoku games. Undo preserves the assistance flag.',
    keepBest: 'Fastest times per board', saveRecords: 'Save settings',
    limitHelp: 'Choose 1–100. Lowering the limit permanently removes slower times from every board. Totals stay unchanged.',
    completed: '{n} wins', noWins: 'No wins in this category yet.', finishedOn: 'Date', rank: 'Rank',
    ratings: 'Puzzle ratings', time: 'Time',
    boardInfo: 'Game details', touchActions: 'Tap to {tap}, press and hold to {hold}.',
    jigsaw: 'Jigsaw Sudoku', jigsawIntro: 'Follow the bold borders. Each irregular region needs all nine digits, just like each row and column.',
    jigsawRules: 'Fill each row, column and outlined region with 1–9 exactly once. Each region consists of nine edge-connected cells. Colors may repeat. Regions are numbered by their first cell in reading order.',
    scoring: 'Ratings use a fixed solver. Easy uses naked singles, Medium also uses hidden singles, and Hard adds trial steps. These counts stay fixed even if interactive hints find other methods.',
    singlesCount: 'Single', hiddenCount: 'Hidden', trialsCount: 'Trial', region: 'Region {g}',
    seed: 'Seed', currentSeed: 'Current seed', shuffle: 'Shuffle',
    copyProgress: 'Copy progress link', copied: 'Copied',
    seedHelp: 'Enter a seed to match its puzzle and difficulty.',
    autoNotes: 'Auto', autoHelp: 'Auto fills all empty cells with candidates allowed by the current grid. Undo restores your previous notes in one step.',
    reset: 'Reset', restart: 'Reset puzzle', resetHelp: 'Keep this puzzle and its seed. Clear all entries, notes, time and undo history?',
    undo: 'Undo', erase: 'Erase', notes: 'Notes', hint: 'Hint', newGame: 'New game',
    cellColor: 'Cell color', clearCellColor: 'Clear cell color', clearAllColors: 'Clear all',
    colorAmber: 'Yellow', colorBlue: 'Blue', colorPink: 'Pink', colorGreen: 'Green', colorPurple: 'Purple', colorOrange: 'Orange',
    pause: 'Pause', paused: 'Game paused', resume: 'Resume', close: 'Close', cancel: 'Cancel',
    start: 'Start game', confirm: 'Starting a new puzzle will replace your current progress.',
    abandonGame: 'Discard your current progress and start a new game?',
    rules: 'Fill every row, column and 3×3 box with the numbers 1–9 exactly once. Small numbers on the keypad show how many of each digit are left.',
    pencil: 'Use Notes to toggle candidates in an empty cell. Correct entries clear matching notes in the same row, column and box. Undo restores the previous step.',
    keys: 'Arrow keys move · 1–9 enter · N notes · H hint · Z undo · Delete erase · Space pause',
    won: 'Puzzle complete!', board: 'Sudoku grid', blank: 'Empty', fixed: 'Given', left: 'left',
    at: 'Row {r}, column {c}', fill: 'Fill in {n}', clear: 'Clear mistake',
    single: 'Only candidate', hidden: 'Only position', trial: 'Elimination', error: 'Check this cell',
    singleText: 'Only {n} remains among the candidates for this cell.',
    rowText: 'In row {g}, only this cell still has {n} as a candidate.',
    colText: 'In column {g}, only this cell still has {n} as a candidate.',
    boxText: 'In region {g}, only this cell still has {n} as a candidate.',
    trialText: 'Trying {x} here leaves no complete solution. The only remaining candidate is {n}.',
    errorText: 'With {n} here the puzzle has no solution. Clear it before continuing.',
    storage: 'Progress can only be kept in this tab.',
    updateReady: 'A new version is available.',
    updateNow: 'Refresh',
    catAll: 'All', catNumbers: 'Sudoku', catMines: 'Minesweeper', catShading: 'Shading', catLoops: 'Paths', catDeduction: 'Text Deduction', catCube: 'Cubes',
    prevPage: 'Previous', nextPage: 'Next', pageOf: 'Page {p} / {n}',
    loadingGame: 'Loading game…', loadFailed: 'Failed to load game. Please refresh and try again.'
};
const messages = {
    en: english,
    'zh-CN': {
        brand: '逻辑游戏', home: '游戏大厅', title: '经典数独', category: '逻辑推理',
        intro: '在九宫格中填入 1 至 9，让每行、每列和每宫的数字都不重复。', play: '开始游戏', language: '语言', auto: '跟随浏览器', theme: '主题',
        appearance: '外观模式', modeAuto: '跟随系统', modeLight: '浅色', modeDark: '深色', modeCustom: '自定义',
        defaultColor: '默认颜色', lightDefault: '浅色默认色', darkDefault: '深色默认色', customColor: '自定义',
        customBg: '页面背景', customSurface: '面板表面', customInk: '文字颜色', customAccent: '强调色',
        customSelected: '选中高亮', customGrid: '棋盘线条', resetColors: '恢复默认',
        sage: '松绿', teal: '青碧', ocean: '海蓝', indigo: '靛紫', rose: '玫瑰', amber: '琥珀', slate: '石墨',
        help: '玩法说明', settings: '设置', soundOn: '开启音效', soundOff: '关闭音效',
        vibration: '震动模式', on: '已开启', off: '已关闭',
        difficulty: '难度', easy: '简单', medium: '中等', hard: '困难',
        records: '记录', standings: '通关记录', clearWin: 'Clear 通关', aidedWin: '辅助通关',
        recordSettings: '记录设置', autoAssist: '一键草稿计为辅助',
        assistRule: '查看提示一定计为辅助，手写草稿不计。设置对两种数独之后的一键草稿操作生效。撤回不会清除辅助标记。',
        keepBest: '每榜保留最快局数', saveRecords: '保存设置',
        limitHelp: '可填 1–100。调小后，各榜超出名额的记录将永久移除，累计通关次数不变。',
        completed: '累计通关 {n} 局', noWins: '这个分组还没有通关记录。', finishedOn: '完成日期', rank: '名次',
        ratings: '题目难度评分', time: '用时',
        boardInfo: '本局详情', touchActions: '轻点{tap}，长按{hold}。',
        jigsaw: '异形数独', jigsawIntro: '沿着粗线找出不规则的宫。每行、每列和每个宫都要填入 1 至 9。',
        jigsawRules: '每行、每列和每个粗线围成的宫都要填入 1–9，数字不能重复。每宫有 9 个上下左右相连的格子。颜色可能重复，请以粗线为界。宫按首格从上到下、从左到右编号。',
        scoring: '评分按固定顺序统计唯一候选数、唯一位置和反证的次数。评分时，简单只用唯一候选数，中等还用唯一位置，困难会用反证。游戏中的提示可用其他技巧，评分保持不变。',
        singlesCount: '唯一候选', hiddenCount: '唯一位置', trialsCount: '反证', region: '第 {g} 宫',
        seed: '种子 Seed', currentSeed: '当前种子', shuffle: '换一组',
        copyProgress: '复制进度链接', copied: '已复制',
        seedHelp: '输入相同种子可复现同一题，难度会自动匹配。',
        autoNotes: '一键草稿', autoHelp: '一键草稿会按当前棋盘重新标出所有空格的候选数。撤回一次即可恢复原来的草稿。',
        reset: '重置', restart: '重置本题', resetHelp: '保留题目和种子，清空已填数字、草稿、计时和撤回记录。确定重置吗？',
        undo: '撤回', erase: '擦除', notes: '草稿', hint: '提示', newGame: '新游戏',
        cellColor: '单元格填色', clearCellColor: '清除当前格颜色', clearAllColors: '清空颜色',
        colorAmber: '黄色', colorBlue: '蓝色', colorPink: '粉色', colorGreen: '绿色', colorPurple: '紫色', colorOrange: '橙色',
        pause: '暂停', paused: '游戏已暂停', resume: '继续游戏', close: '关闭', cancel: '取消',
        start: '开始游戏', confirm: '开始新游戏将替换当前进度。',
        abandonGame: '确定要放弃当前进度，开始新游戏吗？',
        rules: '在每一行、每一列和每个 3×3 宫内填入 1–9，数字不能重复。数字键右下角的小数字表示还需填入的个数。',
        pencil: '开启草稿后，在空格里点选数字来标记或取消候选数。填对后，同一行、列、宫中的相应草稿会自动清除。撤回可恢复上一步。',
        keys: '方向键移动 · 1–9 填数 · N 草稿 · H 提示 · Z 撤回 · Delete 擦除 · 空格暂停',
        won: '恭喜完成！', board: '数独棋盘', blank: '空格', fixed: '已知数', left: '剩余',
        at: '第 {r} 行，第 {c} 列', fill: '填入 {n}', clear: '擦除错误',
        single: '唯一候选数', hidden: '唯一位置', trial: '反证法', error: '检查这一步',
        singleText: '这一格只剩下候选数 {n}。',
        rowText: '第 {g} 行只有这一格还保留候选数 {n}。',
        colText: '第 {g} 列只有这一格还保留候选数 {n}。',
        boxText: '第 {g} 宫只有这一格还保留候选数 {n}。',
        trialText: '依次试填 {x}，继续推演都会导致棋盘无解。排除后只剩下 {n}。',
        errorText: '这里填 {n} 会导致棋盘无解。先擦除这个数字，再继续推理。',
        storage: '当前只能在本标签页保留进度。',
        updateReady: '发现新版本，刷新即可更新。',
        updateNow: '立即刷新',
        catAll: '全部', catNumbers: '数独', catMines: '扫雷', catShading: '涂黑', catLoops: '连线', catDeduction: '文字推理', catCube: '魔方',
        prevPage: '上一页', nextPage: '下一页', pageOf: '第 {p} / {n} 页',
        loadingGame: '正在加载游戏…', loadFailed: '游戏加载失败，请刷新重试。'
    },
    'zh-TW': {
        brand: '邏輯遊戲', home: '遊戲大廳', title: '經典數獨', category: '邏輯推理',
        intro: '在九宮格中填入 1 至 9，讓每一橫列、直行和宮內的數字都不重複。', play: '開始遊戲', language: '語言', auto: '跟隨瀏覽器', theme: '主題',
        appearance: '外觀模式', modeAuto: '跟隨系統', modeLight: '淺色', modeDark: '深色', modeCustom: '自訂',
        defaultColor: '預設顏色', lightDefault: '淺色預設色', darkDefault: '深色預設色', customColor: '自訂',
        customBg: '頁面背景', customSurface: '面板表面', customInk: '文字顏色', customAccent: '強調色',
        customSelected: '選取高亮', customGrid: '棋盤線條', resetColors: '重設預設',
        sage: '松綠', teal: '青碧', ocean: '海藍', indigo: '靛紫', rose: '玫瑰', amber: '琥珀', slate: '石墨',
        help: '玩法說明', settings: '設定', soundOn: '開啟音效', soundOff: '關閉音效',
        vibration: '震動模式', on: '已開啟', off: '已關閉',
        difficulty: '難度', easy: '簡單', medium: '中等', hard: '困難',
        records: '紀錄', standings: '通關紀錄', clearWin: 'Clear 通關', aidedWin: '輔助通關',
        recordSettings: '紀錄設定', autoAssist: '一鍵草稿計為輔助',
        assistRule: '查看提示一定計為輔助，手寫草稿不計。設定適用於兩種數獨之後的一鍵草稿操作。復原不會清除輔助標記。',
        keepBest: '每榜保留最快局數', saveRecords: '儲存設定',
        limitHelp: '可填 1–100。調小後，各榜超出名額的紀錄會永久移除，累計通關次數不變。',
        completed: '累計通關 {n} 局', noWins: '這個分組還沒有通關紀錄。', finishedOn: '完成日期', rank: '名次',
        ratings: '題目難度評分', time: '用時',
        boardInfo: '本局詳情', touchActions: '輕點{tap}，長按{hold}。',
        jigsaw: '異形數獨', jigsawIntro: '沿著粗線找出不規則的宮。每一橫列、直行和宮內都要填入 1 至 9。',
        jigsawRules: '每一橫列、直行和粗線圍成的宮都要填入 1–9，數字不能重複。每宮有 9 個上下左右相連的格子。顏色可能重複，請以粗線為界。宮按首格從上到下、從左到右編號。',
        scoring: '評分按固定順序統計唯一候選數、唯一位置和反證的次數。評分時，簡單只用唯一候選數，中等還用唯一位置，困難會用反證。遊戲中的提示可用其他技巧，評分保持不變。',
        singlesCount: '唯一候選', hiddenCount: '唯一位置', trialsCount: '反證', region: '第 {g} 宮',
        seed: '種子 Seed', currentSeed: '目前種子', shuffle: '換一組',
        copyProgress: '複製進度連結', copied: '已複製',
        seedHelp: '輸入相同種子可重現同一題，難度會自動配對。',
        autoNotes: '一鍵草稿', autoHelp: '一鍵草稿會依目前的盤面重新標出所有空格的候選數。按一次復原即可恢復原來的草稿。',
        reset: '重設', restart: '重設本題', resetHelp: '保留題目和種子，清除已填數字、草稿、計時和復原記錄。確定重設嗎？',
        undo: '復原', erase: '擦除', notes: '草稿', hint: '提示', newGame: '新遊戲',
        cellColor: '儲存格填色', clearCellColor: '清除目前格顏色', clearAllColors: '清空顏色',
        colorAmber: '黃色', colorBlue: '藍色', colorPink: '粉色', colorGreen: '綠色', colorPurple: '紫色', colorOrange: '橙色',
        pause: '暫停', paused: '遊戲已暫停', resume: '繼續遊戲', close: '關閉', cancel: '取消',
        start: '開始遊戲', confirm: '開始新遊戲將取代目前的進度。',
        abandonGame: '確定要放棄目前的進度，開始新遊戲嗎？',
        rules: '在每一橫列、每一直行和每個 3×3 宮內填入 1–9，數字不能重複。數字鍵右下角的小數字表示尚需填入的個數。',
        pencil: '開啟草稿後，在空格中點選數字來標記或取消候選數。填對後會自動清除相關的草稿。按復原可回到上一步。',
        keys: '方向鍵移動 · 1–9 填數 · N 草稿 · H 提示 · Z 復原 · Delete 擦除 · 空白鍵暫停',
        won: '恭喜完成！', board: '數獨棋盤', blank: '空格', fixed: '已知數', left: '剩餘',
        at: '第 {r} 橫列，第 {c} 直行', fill: '填入 {n}', clear: '擦除錯誤',
        single: '唯一候選數', hidden: '唯一位置', trial: '反證法', error: '檢查這一步',
        singleText: '這一格只剩下候選數 {n}。',
        rowText: '第 {g} 橫列只有這一格還保留候選數 {n}。',
        colText: '第 {g} 直行只有這一格還保留候選數 {n}。',
        boxText: '第 {g} 宮只有這一格還保留候選數 {n}。',
        trialText: '嘗試填入 {x}，繼續推演都會導致棋盤無解。排除後只剩下 {n}。',
        errorText: '這裡填 {n} 會導致棋盤無解。先擦除這個數字，再繼續推理。',
        storage: '目前只能在這個分頁保留進度。',
        updateReady: '發現新版本，重新整理即可更新。',
        updateNow: '立即重新整理',
        catAll: '全部', catNumbers: '數獨', catMines: '掃雷', catShading: '塗黑', catLoops: '連線', catDeduction: '文字推理', catCube: '魔術方塊',
        prevPage: '上一頁', nextPage: '下一頁', pageOf: '第 {p} / {n} 頁',
        loadingGame: '正在載入遊戲…', loadFailed: '遊戲載入失敗，請重新整理重試。'
    },
    ja: {
        brand: 'ロジックゲーム', home: 'ホーム', title: '数独', category: '論理パズル',
        intro: '各行、各列、各ブロックに 1 から 9 までの数字を一度ずつ入れましょう。', play: 'プレイする', language: '言語', auto: 'ブラウザに合わせる', theme: 'テーマ',
        appearance: '外観モード', modeAuto: 'システム', modeLight: 'ライト', modeDark: 'ダーク', modeCustom: 'カスタム',
        defaultColor: 'デフォルト色', lightDefault: 'ライトの配色', darkDefault: 'ダークの配色', customColor: 'カスタム',
        customBg: '背景', customSurface: 'パネル', customInk: '文字', customAccent: 'アクセント',
        customSelected: '選択ハイライト', customGrid: 'グリッド線', resetColors: 'リセット',
        sage: 'セージ', teal: 'ティール', ocean: 'オーシャン', indigo: 'インディゴ', rose: 'ローズ', amber: 'アンバー', slate: 'スレート',
        help: '遊び方', settings: '設定', soundOn: '音をオン', soundOff: '音をオフ',
        vibration: 'バイブレーション', on: 'オン', off: 'オフ',
        difficulty: '難易度', easy: '初級', medium: '中級', hard: '上級',
        records: '記録', standings: 'クリア記録', clearWin: 'クリア', aidedWin: 'アシストあり',
        recordSettings: '記録設定', autoAssist: '自動メモをアシストに含める',
        assistRule: 'ヒントの表示はアシストに含み、手動メモは含みません。設定は両方の数独で次の自動メモから有効です。操作を戻してもアシストの判定は残ります。',
        keepBest: '各部門の保存件数', saveRecords: '設定を保存',
        limitHelp: '1～100 件。件数を減らすと各部門で上限を超えた遅い記録が削除されます。累計回数は変わりません。',
        completed: '累計 {n} 回クリア', noWins: 'この部門の記録はまだありません。', finishedOn: '日付', rank: '順位',
        ratings: '問題の難易度評価', time: '時間',
        boardInfo: 'ゲームの詳細', touchActions: 'タップで「{tap}」、長押しで「{hold}」。',
        jigsaw: 'ジグソー数独', jigsawIntro: '太線で囲まれた不規則なブロックと各行、各列に 1 から 9 を一度ずつ入れましょう。',
        jigsawRules: '各行、各列、太線で囲まれた各ブロックに 1–9 を一度ずつ入れます。各ブロックは上下左右につながる 9 マスです。同じ色でも太線で区別し、最初のマスが現れる順に上から左から数えます。',
        scoring: '固定の手順で唯一の候補、唯一の位置、背理法の回数を数えます。初級は候補だけ、中級は位置も使い、上級では背理法も使います。ヒントで他の解き方を使っても評価は変わりません。',
        singlesCount: '候補', hiddenCount: '位置', trialsCount: '背理法', region: '第 {g} ブロック',
        seed: 'シード', currentSeed: '現在のシード', shuffle: '入れ替え',
        copyProgress: '進行リンクをコピー', copied: 'コピー済み',
        seedHelp: '同じシードを入力すると同じ問題と難易度になります。',
        autoNotes: '自動メモ', autoHelp: '自動メモは現在の盤面からすべての空きマスの候補を計算します。「戻す」を一度押せば以前のメモに戻ります。',
        reset: 'リセット', restart: '問題をリセット', resetHelp: '問題とシードを残し、入力した数字、メモ、時間、操作履歴を消去しますか？',
        undo: '戻す', erase: '消す', notes: 'メモ', hint: 'ヒント', newGame: '新しいゲーム',
        cellColor: 'マスの色分け', clearCellColor: 'このマスの色を消す', clearAllColors: '全消去',
        colorAmber: '黄', colorBlue: '青', colorPink: 'ピンク', colorGreen: '緑', colorPurple: '紫', colorOrange: 'オレンジ',
        pause: '一時停止', paused: '一時停止中', resume: '再開', close: '閉じる', cancel: 'キャンセル',
        start: '開始する', confirm: '新しいゲームを始めると、現在の進行状況は失われます。',
        abandonGame: '現在の進行状況を破棄して、新しいゲームを始めますか？',
        rules: '各行、各列、各 3×3 ブロックに 1–9 を一度ずつ入れます。キーの右下の数字は残りの個数です。',
        pencil: 'メモをオンにして候補を追加・削除します。正解すると同じ行、列、ブロックの該当するメモが消えます。「戻す」で元に戻せます。',
        keys: '矢印で移動 · 1–9 入力 · N メモ · H ヒント · Z 戻す · Delete 消す · スペース 一時停止',
        won: 'クリア！', board: '数独の盤面', blank: '空きマス', fixed: '初期数字', left: '残り',
        at: '{r} 行 {c} 列', fill: '{n} を入力', clear: 'ミスを消す',
        single: '唯一の候補', hidden: '唯一の位置', trial: '背理法', error: 'このマスを確認',
        singleText: 'このマスの候補は {n} だけです。',
        rowText: '{g} 行目で候補に {n} が残るのはここだけです。',
        colText: '{g} 列目で候補に {n} が残るのはここだけです。',
        boxText: '第 {g} ブロックで候補に {n} が残るのはここだけです。',
        trialText: '{x} を試すと、どの場合も解が存在しません。残る候補は {n} だけです。',
        errorText: 'ここに {n} を入れると解がなくなります。まずこの数字を消しましょう。',
        storage: 'このタブでのみ進行状況が保持されます。',
        updateReady: '新しいバージョンがあります。',
        updateNow: '更新する',
        catAll: 'すべて', catNumbers: '数独', catMines: 'マインスイーパー', catShading: '塗り', catLoops: '線', catDeduction: '文章推理', catCube: 'キューブ',
        prevPage: '前へ', nextPage: '次へ', pageOf: '{p} / {n} ページ',
        loadingGame: 'ゲームを読み込み中…', loadFailed: 'ゲームの読み込みに失敗しました。再読み込みしてください。'
    }
};

// --- src/theme.ts ---
"use strict";
const themeModes = ['auto', 'light', 'dark', 'custom'];
const paletteIds = ['sage', 'teal', 'ocean', 'indigo', 'rose', 'amber', 'slate'];
const paletteHex = {
    sage: '#18765f',
    teal: '#0e7c86',
    ocean: '#2563eb',
    indigo: '#6d4aff',
    rose: '#c94662',
    amber: '#b86416',
    slate: '#475569',
};
const customColorKeys = ['bg', 'surface', 'ink', 'accent', 'selected', 'grid'];
const defaultCustomColors = {
    bg: '#f4f6f8',
    surface: '#ffffff',
    ink: '#1e293b',
    accent: '#2563eb',
    selected: '#bfdbfe',
    grid: '#334155',
};
const defaultTheme = {
    mode: 'auto',
    light: 'sage',
    dark: 'ocean',
    custom: { ...defaultCustomColors },
};
function isHexColor(value) {
    return /^#[0-9a-f]{6}$/i.test(value);
}
function isPaletteId(value) {
    return paletteIds.includes(value);
}
function normalizeThemeColor(value, fallback) {
    if (typeof value !== 'string')
        return fallback;
    const trimmed = value.trim().toLowerCase();
    if (isPaletteId(trimmed))
        return trimmed;
    if (isHexColor(trimmed))
        return trimmed;
    return fallback;
}
function resolveColorHex(color) {
    return isPaletteId(color) ? paletteHex[color] : isHexColor(color) ? color.toLowerCase() : paletteHex.sage;
}
function parseCustomColors(raw) {
    const result = { ...defaultCustomColors };
    if (!isObject(raw))
        return result;
    for (const key of customColorKeys) {
        const value = raw[key];
        if (typeof value === 'string' && isHexColor(value.trim())) {
            result[key] = value.trim().toLowerCase();
        }
    }
    return result;
}
function parseThemePrefs(raw) {
    if (!isObject(raw))
        return { ...defaultTheme, custom: { ...defaultCustomColors } };
    const hasNew = 'mode' in raw || 'light' in raw || 'dark' in raw || 'custom' in raw;
    if (hasNew) {
        const mode = themeModes.find(m => m === raw.mode) ?? defaultTheme.mode;
        return {
            mode,
            light: normalizeThemeColor(raw.light, defaultTheme.light),
            dark: normalizeThemeColor(raw.dark, defaultTheme.dark),
            custom: parseCustomColors(raw.custom),
        };
    }
    const custom = { ...defaultCustomColors };
    switch (raw.theme) {
        case 'coast': return { mode: 'auto', light: 'ocean', dark: 'ocean', custom };
        case 'dusk': return { mode: 'auto', light: 'rose', dark: 'rose', custom };
        case 'night': return { mode: 'dark', light: defaultTheme.light, dark: 'ocean', custom };
        default: return { ...defaultTheme, custom };
    }
}
function resolveThemeMode(mode, systemDark, custom) {
    if (mode === 'custom')
        return custom && luminance(custom.surface) < 0.28 ? 'dark' : 'light';
    return mode === 'auto' ? (systemDark ? 'dark' : 'light') : mode;
}
function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) {
    const byte = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return '#' + byte(r) + byte(g) + byte(b);
}
function rgbToHsl(r, g, b) {
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    if (max === min)
        return { h: 0, s: 0, l };
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h = 0;
    if (max === rn)
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn)
        h = (bn - rn) / d + 2;
    else
        h = (rn - gn) / d + 4;
    return { h: h * 60, s, l };
}
function hslToRgb(h, s, l) {
    const hn = ((h % 360) + 360) % 360;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (hn < 60)
        [r, g, b] = [c, x, 0];
    else if (hn < 120)
        [r, g, b] = [x, c, 0];
    else if (hn < 180)
        [r, g, b] = [0, c, x];
    else if (hn < 240)
        [r, g, b] = [0, x, c];
    else if (hn < 300)
        [r, g, b] = [x, 0, c];
    else
        [r, g, b] = [c, 0, x];
    return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}
function hslHex(h, s, l) {
    const [r, g, b] = hslToRgb(h, Math.max(0, Math.min(1, s)), Math.max(0, Math.min(1, l)));
    return rgbToHex(r, g, b);
}
function luminance(hex) {
    const [r, g, b] = hexToRgb(hex).map(v => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrastRatio(a, b) {
    const la = luminance(a), lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
function tuneLightness(h, s, startL, against, minRatio, step) {
    let l = startL;
    let hex = hslHex(h, s, l);
    for (let i = 0; i < 40 && contrastRatio(hex, against) < minRatio; i++) {
        l = Math.max(0.08, Math.min(0.94, l + step));
        hex = hslHex(h, s, l);
    }
    return hex;
}
function paletteTokens(color, mode) {
    const baseHex = resolveColorHex(color);
    const { h, s } = rgbToHsl(...hexToRgb(baseHex));
    const neutral = s < 0.08;
    const tintS = neutral ? 0.04 : Math.min(s, 0.75);
    if (mode === 'light') {
        const bg = hslHex(h, neutral ? 0.03 : Math.min(s * 0.35, 0.20), 0.96);
        const surface = '#ffffff';
        const accentS = neutral ? 0.08 : Math.max(0.32, Math.min(s, 0.78));
        const accent = tuneLightness(h, accentS, 0.38, surface, 4.8, -0.02);
        const deep = tuneLightness(h, accentS, 0.34, '#ffffff', 5.0, -0.02);
        const entry = tuneLightness(h, neutral ? 0.12 : Math.max(0.45, Math.min(s, 0.85)), 0.37, surface, 4.8, -0.02);
        return {
            '--bg': bg,
            '--surface': surface,
            '--border': hslHex(h, neutral ? 0.04 : Math.min(tintS * 0.32, 0.18), 0.88),
            '--ink': hslHex(h, neutral ? 0.06 : Math.min(tintS * 0.40, 0.26), 0.15),
            '--muted': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.25, 0.17), 0.42),
            '--accent': accent,
            '--deep': deep,
            '--entry': entry,
            '--wash': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.58, 0.42), 0.935),
            '--key': hslHex(h, neutral ? 0.04 : Math.min(tintS * 0.42, 0.30), 0.955),
            '--match': hslHex(h, neutral ? 0.06 : Math.min(tintS * 0.70, 0.52), 0.865),
            '--selected': hslHex(h, neutral ? 0.08 : Math.min(tintS * 0.78, 0.62), 0.785),
            '--grid': hslHex(h, neutral ? 0.06 : Math.min(tintS * 0.35, 0.24), 0.29),
            '--line': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.26, 0.19), 0.78),
            '--red': '#d14343',
            '--pink': '#fde8e8',
        };
    }
    const bg = hslHex(h, neutral ? 0.04 : Math.min(tintS * 0.32, 0.20), 0.095);
    const surface = hslHex(h, neutral ? 0.04 : Math.min(tintS * 0.30, 0.19), 0.14);
    const accentS = neutral ? 0.10 : Math.max(0.45, Math.min(s, 0.80));
    const accent = tuneLightness(h, accentS, 0.72, surface, 5.2, 0.02);
    const deep = tuneLightness(h, neutral ? 0.10 : Math.max(0.42, Math.min(s, 0.72)), 0.40, '#ffffff', 4.6, -0.02);
    const entry = tuneLightness(h, neutral ? 0.12 : Math.max(0.55, Math.min(s, 0.88)), 0.75, surface, 5.5, 0.02);
    return {
        '--bg': bg,
        '--surface': surface,
        '--border': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.28, 0.18), 0.23),
        '--ink': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.25, 0.16), 0.93),
        '--muted': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.22, 0.16), 0.67),
        '--accent': accent,
        '--deep': deep,
        '--entry': entry,
        '--wash': hslHex(h, neutral ? 0.06 : Math.min(tintS * 0.36, 0.24), 0.20),
        '--key': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.32, 0.22), 0.205),
        '--match': hslHex(h, neutral ? 0.08 : Math.min(tintS * 0.48, 0.34), 0.285),
        '--selected': hslHex(h, neutral ? 0.10 : Math.min(tintS * 0.58, 0.42), 0.355),
        '--grid': hslHex(h, neutral ? 0.06 : Math.min(tintS * 0.32, 0.24), 0.62),
        '--line': hslHex(h, neutral ? 0.05 : Math.min(tintS * 0.26, 0.19), 0.30),
        '--red': '#ff8b8b',
        '--pink': '#4a252c',
    };
}
function mixHex(a, b, weightB) {
    const [ar, ag, ab] = hexToRgb(a);
    const [br, bg, bb] = hexToRgb(b);
    const w = Math.max(0, Math.min(1, weightB));
    return rgbToHex(ar + (br - ar) * w, ag + (bg - ag) * w, ab + (bb - ab) * w);
}
function customTokens(custom) {
    const isDark = luminance(custom.surface) < 0.28;
    const { h, s, l } = rgbToHsl(...hexToRgb(custom.accent));
    const deep = contrastRatio(custom.accent, '#ffffff') >= 4.2
        ? custom.accent
        : tuneLightness(h, Math.max(s, 0.2), Math.min(l, 0.42), '#ffffff', 4.5, -0.02);
    const bgSurfaceClose = contrastRatio(custom.bg, custom.surface) < 1.08;
    const key = bgSurfaceClose
        ? mixHex(custom.surface, custom.ink, isDark ? 0.08 : 0.05)
        : mixHex(custom.bg, custom.surface, isDark ? 0.35 : 0.45);
    return {
        '--bg': custom.bg,
        '--surface': custom.surface,
        '--border': mixHex(custom.grid, custom.surface, isDark ? 0.72 : 0.80),
        '--ink': custom.ink,
        '--muted': mixHex(custom.ink, custom.surface, 0.38),
        '--accent': custom.accent,
        '--deep': deep,
        '--entry': custom.accent,
        '--wash': mixHex(custom.selected, custom.surface, 0.66),
        '--key': key,
        '--match': mixHex(custom.selected, custom.surface, 0.34),
        '--selected': custom.selected,
        '--grid': custom.grid,
        '--line': mixHex(custom.grid, custom.surface, isDark ? 0.58 : 0.65),
        '--red': isDark ? '#ff8b8b' : '#d14343',
        '--pink': isDark ? '#4a252c' : '#fde8e8',
    };
}
function applyTheme(prefs, systemDark) {
    const mode = resolveThemeMode(prefs.mode, systemDark, prefs.custom);
    const tokens = prefs.mode === 'custom'
        ? customTokens(prefs.custom)
        : paletteTokens(prefs[mode], mode);
    document.body.dataset.mode = mode;
    document.documentElement.style.colorScheme = mode;
    for (const [key, value] of Object.entries(tokens)) {
        document.body.style.setProperty(key, value);
    }
    return mode;
}

// --- src/svg-assets.ts ---
"use strict";
// Auto-generated by tools/build-svg.mjs from static/svg/**. Do not edit directly.
const SVG_ICON_SPRITE = "<symbol id=\"arrowRight\" viewBox=\"0 0 24 24\"><path d=\"M4 12h16m-7-7 7 7-7 7\"/></symbol><symbol id=\"autoPen\" viewBox=\"0 0 24 24\"><path d=\"m3 21 1-4L14 7l3 3L7 20ZM11 10l3 3M5 3v6M2 6h6m11 8v7m-3.5-3.5h7M19 2v4m-2-2h4\"/></symbol><symbol id=\"backIcon\" viewBox=\"0 0 24 24\"><path d=\"M19 12H5m6-6-6 6 6 6\"/></symbol><symbol id=\"bars\" viewBox=\"0 0 24 24\"><path stroke-width=\"3.6\" d=\"M5 19v-4m7 4V9m7 10V4\"/></symbol><symbol id=\"bulb\" viewBox=\"0 0 24 24\"><path d=\"M9 17c0-3-4-4-4-8a7 7 0 1 1 14 0c0 4-4 5-4 8ZM10 21h4m-2-4v-6m-2-2 2 2 2-2\"/></symbol><symbol id=\"check\" viewBox=\"0 0 24 24\"><path d=\"m5 12 5 5 9-10\"/></symbol><symbol id=\"chevron\" viewBox=\"0 0 24 24\"><path d=\"m6 9 6 6 6-6\"/></symbol><symbol id=\"clock\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"9.5\"/><path d=\"M12 6v6l4 2\"/></symbol><symbol id=\"cross\" viewBox=\"0 0 24 24\"><path d=\"M6 6l12 12M6 18 18 6\"/></symbol><symbol id=\"cubeArrowsIcon\" viewBox=\"0 0 24 24\"><path d=\"M12 20V4m-7 7 7-7 7 7\"/></symbol><symbol id=\"cubeBookIcon\" viewBox=\"0 0 24 24\"><path d=\"M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5v-13ZM4 18.5A2.5 2.5 0 0 1 6.5 16H20\"/></symbol><symbol id=\"cubeLockIcon\" viewBox=\"0 0 24 24\"><path d=\"M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/></symbol><symbol id=\"cubeViewIcon\" viewBox=\"0 0 24 24\"><path d=\"M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5M7 9l5-3 5 3v6l-5 3-5-3zM7 9l5 3 5-3M12 12v6\"/></symbol><symbol id=\"diceIcon\" viewBox=\"0 0 24 24\"><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"3\"/><g fill=\"currentColor\" stroke=\"none\"><circle cx=\"8.5\" cy=\"8.5\" r=\"1.4\"/><circle cx=\"15.5\" cy=\"8.5\" r=\"1.4\"/><circle cx=\"12\" cy=\"12\" r=\"1.4\"/><circle cx=\"8.5\" cy=\"15.5\" r=\"1.4\"/><circle cx=\"15.5\" cy=\"15.5\" r=\"1.4\"/></g></symbol><symbol id=\"digIcon\" viewBox=\"0 0 24 24\"><path d=\"M3 3l16 7-7 2-2 7zM13 13l7 7\" stroke-width=\"2\"/></symbol><symbol id=\"eraser\" viewBox=\"0 0 24 24\"><path d=\"m4 17-1-1q-1-1 0-2L14 3q1-1 2 0l5 5q1 1 0 2L10 21H8zm4-8 7 7m-5 5h11\"/></symbol><symbol id=\"gear\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z\"/></symbol><symbol id=\"globe\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"9.5\"/><ellipse cx=\"12\" cy=\"12\" rx=\"4.3\" ry=\"9.5\"/><path d=\"M3 12h18\"/></symbol><symbol id=\"gridIcon\" viewBox=\"0 0 24 24\"><path d=\"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z\"/></symbol><symbol id=\"infoIcon\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"9.5\"/><path d=\"M11 11h1v5h1M11 16h1\"/><circle cx=\"12\" cy=\"7.5\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/></symbol><symbol id=\"mineIcon\" viewBox=\"0 0 24 24\"><path d=\"M12 2v20M2 12h20M5 5l14 14M5 19 19 5\" stroke-width=\"2.4\"/><circle cx=\"12\" cy=\"12\" r=\"7\" fill=\"currentColor\"/><circle cx=\"9.5\" cy=\"9.5\" r=\"1.8\" fill=\"white\" stroke=\"none\"/></symbol><symbol id=\"mute\" viewBox=\"0 0 24 24\"><path d=\"M3 9h4l5-5v16l-5-5H3zM16 10l5 5m0-5-5 5\"/></symbol><symbol id=\"palette\" viewBox=\"0 0 24 24\"><path d=\"M12 2a10 10 0 1 0 0 20c4 0-1-6 3-6h2a5 5 0 0 0 5-5c0-5-5-9-10-9Z\"/><g fill=\"currentColor\" stroke=\"none\"><circle cx=\"6.8\" cy=\"13\" r=\"1.4\"/><circle cx=\"8.5\" cy=\"8\" r=\"1.4\"/><circle cx=\"13.5\" cy=\"6.7\" r=\"1.4\"/><circle cx=\"17.4\" cy=\"10\" r=\"1.4\"/></g></symbol><symbol id=\"pauseIcon\" viewBox=\"0 0 24 24\"><path stroke-width=\"4.5\" d=\"M8 6v12m8-12v12\"/></symbol><symbol id=\"pen\" viewBox=\"0 0 24 24\"><path d=\"m3 21 1-5L17 3q1-1 2 0l2 2q1 1 0 2L8 20zm11-15 4 4M13 21h8\"/></symbol><symbol id=\"pennant\" viewBox=\"0 0 24 24\"><path d=\"M5 21h14M10 20V3\" stroke-width=\"2.4\"/><path d=\"M10 3 21 7.5 10 12Z\" fill=\"#f76145\" stroke=\"#d84934\"/></symbol><symbol id=\"plus\" viewBox=\"0 0 24 24\"><path d=\"M12 4v16M4 12h16\"/></symbol><symbol id=\"question\" viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"9.5\"/><path d=\"M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1-1.5 2.4M12 17h.01\"/></symbol><symbol id=\"restart\" viewBox=\"0 0 24 24\"><path d=\"M3 4v6h6M3 10a9 9 0 1 1 1.8 7\"/></symbol><symbol id=\"resumeIcon\" viewBox=\"0 0 24 24\"><path fill=\"currentColor\" d=\"M7 4l12 8-12 8Z\"/></symbol><symbol id=\"sliders\" viewBox=\"0 0 24 24\"><path d=\"M3 7h5m4 0h9M3 17h10m4 0h4\"/><circle cx=\"10\" cy=\"7\" r=\"2\"/><circle cx=\"15\" cy=\"17\" r=\"2\"/></symbol><symbol id=\"trophy\" viewBox=\"0 0 24 24\"><path d=\"M6 3h12v5a6 7 0 0 1-12 0zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v5m-4 1h8\"/></symbol><symbol id=\"undoIcon\" viewBox=\"0 0 24 24\"><path d=\"M9 4 3 10l6 6m-6-6h11a6 6 0 0 1 0 12h-2\" transform=\"translate(0 -1)\"/></symbol><symbol id=\"vibrateIcon\" viewBox=\"0 0 24 24\"><rect x=\"8\" y=\"4\" width=\"8\" height=\"16\" rx=\"2\"/><path d=\"M5 8v8M2 10v4M19 8v8M22 10v4\"/></symbol><symbol id=\"volume\" viewBox=\"0 0 24 24\"><path d=\"M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14\"/></symbol>";
const SVG_PREVIEWS = {
    "bridges": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><line x1=\"28\" y1=\"28\" x2=\"92\" y2=\"28\" stroke=\"var(--accent)\" stroke-width=\"2.8\"/><line x1=\"28\" y1=\"35\" x2=\"92\" y2=\"35\" stroke=\"var(--accent)\" stroke-width=\"2.8\"/><line x1=\"28\" y1=\"31.5\" x2=\"28\" y2=\"88.5\" stroke=\"var(--accent)\" stroke-width=\"3.2\"/><line x1=\"92\" y1=\"31.5\" x2=\"92\" y2=\"88.5\" stroke=\"var(--accent)\" stroke-width=\"3.2\"/><line x1=\"28\" y1=\"88.5\" x2=\"92\" y2=\"88.5\" stroke=\"var(--accent)\" stroke-width=\"3.2\"/><circle cx=\"28\" cy=\"31.5\" r=\"14.5\" fill=\"var(--surface)\" stroke=\"var(--ink)\" stroke-width=\"2.4\"/><circle cx=\"92\" cy=\"31.5\" r=\"14.5\" fill=\"var(--surface)\" stroke=\"var(--ink)\" stroke-width=\"2.4\"/><circle cx=\"28\" cy=\"88.5\" r=\"14.5\" fill=\"var(--surface)\" stroke=\"var(--ink)\" stroke-width=\"2.4\"/><circle cx=\"92\" cy=\"88.5\" r=\"14.5\" fill=\"var(--surface)\" stroke=\"var(--ink)\" stroke-width=\"2.4\"/><text x=\"28\" y=\"37\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"700\" fill=\"var(--ink)\">3</text><text x=\"92\" y=\"37\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"700\" fill=\"var(--ink)\">3</text><text x=\"28\" y=\"94\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"700\" fill=\"var(--ink)\">2</text><text x=\"92\" y=\"94\" text-anchor=\"middle\" font-size=\"14\" font-weight=\"700\" fill=\"var(--ink)\">2</text></svg>",
    "calcudoku": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"0\" y=\"0\" width=\"80\" height=\"40\" fill=\"var(--wash)\" opacity=\"0.5\"/><rect x=\"80\" y=\"0\" width=\"40\" height=\"80\" fill=\"var(--match)\" opacity=\"0.45\"/><rect x=\"0\" y=\"40\" width=\"40\" height=\"80\" fill=\"var(--match)\" opacity=\"0.45\"/><rect x=\"40\" y=\"80\" width=\"80\" height=\"40\" fill=\"var(--wash)\" opacity=\"0.5\"/><path d=\"M40 0v120M80 0v120M0 40h120M0 80h120\" stroke=\"var(--line)\" stroke-width=\"1\"/><path d=\"M80 0v80H40V40H0 M40 40v80 M40 80h80\" fill=\"none\" stroke=\"var(--ink)\" stroke-width=\"2.8\"/><g font-size=\"11\" font-weight=\"700\" fill=\"var(--accent)\" font-family=\"system-ui,sans-serif\"><text x=\"6\" y=\"14\">5+</text><text x=\"86\" y=\"14\">6×</text><text x=\"6\" y=\"54\">1−</text><text x=\"46\" y=\"54\">2</text><text x=\"46\" y=\"94\">3+</text></g><g font-size=\"17\" font-weight=\"700\" text-anchor=\"middle\" fill=\"var(--ink)\" font-family=\"system-ui,sans-serif\"><text x=\"20\" y=\"32\">2</text><text x=\"60\" y=\"32\">3</text><text x=\"100\" y=\"32\">1</text><text x=\"60\" y=\"72\">2</text></g></svg>",
    "clues": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"8\" y=\"8\" width=\"48\" height=\"48\" rx=\"8\" fill=\"rgba(16,185,129,0.2)\" stroke=\"#10b981\" stroke-width=\"2\"/><rect x=\"64\" y=\"8\" width=\"48\" height=\"48\" rx=\"8\" fill=\"rgba(239,68,68,0.2)\" stroke=\"#ef4444\" stroke-width=\"2\"/><rect x=\"8\" y=\"64\" width=\"48\" height=\"48\" rx=\"8\" fill=\"var(--surface)\" stroke=\"var(--line)\" stroke-width=\"2\"/><rect x=\"64\" y=\"64\" width=\"48\" height=\"48\" rx=\"8\" fill=\"rgba(16,185,129,0.2)\" stroke=\"#10b981\" stroke-width=\"2\"/><g fill=\"var(--ink)\" opacity=\"0.75\"><rect x=\"16\" y=\"20\" width=\"24\" height=\"4\" rx=\"2\"/><rect x=\"16\" y=\"30\" width=\"32\" height=\"3\" rx=\"1.5\"/><rect x=\"16\" y=\"38\" width=\"20\" height=\"3\" rx=\"1.5\"/><rect x=\"72\" y=\"20\" width=\"24\" height=\"4\" rx=\"2\"/><rect x=\"72\" y=\"30\" width=\"32\" height=\"3\" rx=\"1.5\"/><rect x=\"72\" y=\"38\" width=\"26\" height=\"3\" rx=\"1.5\"/><rect x=\"72\" y=\"76\" width=\"24\" height=\"4\" rx=\"2\"/><rect x=\"72\" y=\"86\" width=\"30\" height=\"3\" rx=\"1.5\"/></g><text x=\"32\" y=\"96\" font-family=\"system-ui,sans-serif\" font-weight=\"800\" font-size=\"22\" text-anchor=\"middle\" fill=\"var(--accent)\">?</text></svg>",
    "crosssums": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"8\" y=\"8\" width=\"104\" height=\"104\" rx=\"8\" fill=\"var(--surface)\" stroke=\"var(--ink)\" stroke-width=\"2\"/><rect x=\"8\" y=\"8\" width=\"104\" height=\"35\" fill=\"#25323d\"/><rect x=\"8\" y=\"8\" width=\"35\" height=\"104\" fill=\"#25323d\"/><g stroke=\"var(--line)\" stroke-width=\"1.2\"><line x1=\"43\" y1=\"8\" x2=\"43\" y2=\"112\"/><line x1=\"77\" y1=\"8\" x2=\"77\" y2=\"112\"/><line x1=\"8\" y1=\"43\" x2=\"112\" y2=\"43\"/><line x1=\"8\" y1=\"77\" x2=\"112\" y2=\"77\"/></g><g stroke=\"rgba(255,255,255,0.4)\" stroke-width=\"1\"><line x1=\"43\" y1=\"8\" x2=\"77\" y2=\"43\"/><line x1=\"77\" y1=\"8\" x2=\"112\" y2=\"43\"/><line x1=\"8\" y1=\"43\" x2=\"43\" y2=\"77\"/><line x1=\"8\" y1=\"77\" x2=\"43\" y2=\"112\"/></g><g font-family=\"system-ui,sans-serif\" font-weight=\"700\" font-size=\"11\" fill=\"#f8fafc\" text-anchor=\"middle\"><text x=\"54\" y=\"36\">4</text><text x=\"88\" y=\"36\">6</text><text x=\"33\" y=\"56\">3</text><text x=\"33\" y=\"90\">7</text></g><g font-family=\"system-ui,sans-serif\" font-weight=\"700\" font-size=\"18\" fill=\"var(--ink)\" text-anchor=\"middle\"><text x=\"60\" y=\"66\">1</text><text x=\"95\" y=\"66\" fill=\"var(--accent)\">2</text><text x=\"60\" y=\"100\">3</text><text x=\"95\" y=\"100\">4</text></g></svg>",
    "cryptarithm": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"10\" y=\"10\" width=\"100\" height=\"100\" rx=\"10\" fill=\"var(--surface)\" stroke=\"var(--ink)\" stroke-width=\"2\"/><g font-family=\"ui-monospace,monospace\" font-weight=\"800\" font-size=\"16\" text-anchor=\"end\"><text x=\"98\" y=\"39\" fill=\"var(--ink)\">SEND</text><text x=\"98\" y=\"62\" fill=\"var(--accent)\">+MORE</text><line x1=\"22\" y1=\"71\" x2=\"100\" y2=\"71\" stroke=\"var(--ink)\" stroke-width=\"2.4\"/><text x=\"98\" y=\"94\" fill=\"var(--ink)\">MONEY</text></g></svg>",
    "cube": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><g transform=\"matrix(.8 .4 -.8 .4 60 8)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#f6faff\"/><path d=\"M0 20H60M0 40H60M20 0V60M40 0V60\" fill=\"none\"/></g><g transform=\"matrix(.8 .4 0 .95 12 32)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#0eba79\"/><path d=\"M0 20H60M0 40H60M20 0V60M40 0V60\" fill=\"none\"/></g><g transform=\"matrix(.8 -.4 0 .95 60 56)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#ef4248\"/><path d=\"M0 20H60M0 40H60M20 0V60M40 0V60\" fill=\"none\"/></g></svg>",
    "dominosa": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"6\" y=\"10\" width=\"50\" height=\"28\" rx=\"6\" fill=\"var(--wash)\" stroke=\"var(--accent)\" stroke-width=\"2.2\"/><rect x=\"64\" y=\"10\" width=\"50\" height=\"28\" rx=\"6\" fill=\"var(--wash)\" stroke=\"var(--accent)\" stroke-width=\"2.2\"/><rect x=\"6\" y=\"46\" width=\"28\" height=\"64\" rx=\"6\" fill=\"var(--match)\" stroke=\"var(--ink)\" stroke-width=\"2\"/><rect x=\"42\" y=\"46\" width=\"72\" height=\"28\" rx=\"6\" fill=\"var(--wash)\" stroke=\"var(--accent)\" stroke-width=\"2.2\"/><rect x=\"42\" y=\"82\" width=\"72\" height=\"28\" rx=\"6\" fill=\"var(--match)\" stroke=\"var(--ink)\" stroke-width=\"2\"/><g font-size=\"14\" font-weight=\"700\" text-anchor=\"middle\" fill=\"var(--ink)\" font-family=\"system-ui,sans-serif\"><text x=\"19\" y=\"29\">0</text><text x=\"43\" y=\"29\">1</text><text x=\"77\" y=\"29\">2</text><text x=\"101\" y=\"29\">2</text><text x=\"20\" y=\"65\">1</text><text x=\"20\" y=\"99\">3</text><text x=\"60\" y=\"65\">0</text><text x=\"96\" y=\"65\">3</text><text x=\"60\" y=\"101\">2</text><text x=\"96\" y=\"101\">1</text></g></svg>",
    "fifteen": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"8\" y=\"8\" width=\"104\" height=\"104\" rx=\"10\" fill=\"var(--key)\"/><g fill=\"var(--surface)\" stroke=\"var(--line)\" stroke-width=\"1.4\"><rect x=\"13\" y=\"13\" width=\"29\" height=\"29\" rx=\"5\"/><rect x=\"45.5\" y=\"13\" width=\"29\" height=\"29\" rx=\"5\"/><rect x=\"78\" y=\"13\" width=\"29\" height=\"29\" rx=\"5\"/><rect x=\"13\" y=\"45.5\" width=\"29\" height=\"29\" rx=\"5\"/><rect x=\"45.5\" y=\"45.5\" width=\"29\" height=\"29\" rx=\"5\"/><rect x=\"78\" y=\"45.5\" width=\"29\" height=\"29\" rx=\"5\"/><rect x=\"13\" y=\"78\" width=\"29\" height=\"29\" rx=\"5\"/><rect x=\"45.5\" y=\"78\" width=\"29\" height=\"29\" rx=\"5\"/></g><g font-family=\"system-ui,sans-serif\" font-weight=\"800\" font-size=\"14\" text-anchor=\"middle\" fill=\"var(--ink)\"><text x=\"27.5\" y=\"33\">1</text><text x=\"60\" y=\"33\">2</text><text x=\"92.5\" y=\"33\">3</text><text x=\"27.5\" y=\"65.5\">4</text><text x=\"60\" y=\"65.5\">5</text><text x=\"92.5\" y=\"65.5\">6</text><text x=\"27.5\" y=\"98\">7</text><text x=\"60\" y=\"98\" fill=\"var(--accent)\">8</text></g></svg>",
    "filling": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"8\" y=\"8\" width=\"104\" height=\"104\" rx=\"10\" fill=\"var(--surface)\"/><rect x=\"9\" y=\"9\" width=\"50\" height=\"50\" fill=\"rgba(59,130,246,0.18)\"/><rect x=\"61\" y=\"9\" width=\"50\" height=\"24\" fill=\"rgba(245,158,11,0.2)\"/><rect x=\"61\" y=\"35\" width=\"50\" height=\"50\" fill=\"rgba(16,185,129,0.18)\"/><rect x=\"9\" y=\"61\" width=\"50\" height=\"50\" fill=\"rgba(139,92,246,0.18)\"/><g stroke=\"var(--line)\" stroke-width=\"1.2\"><line x1=\"34\" y1=\"8\" x2=\"34\" y2=\"112\"/><line x1=\"86\" y1=\"8\" x2=\"86\" y2=\"112\"/><line x1=\"8\" y1=\"34\" x2=\"112\" y2=\"34\"/><line x1=\"8\" y1=\"86\" x2=\"112\" y2=\"86\"/></g><g stroke=\"var(--ink)\" stroke-width=\"2.4\" fill=\"none\"><line x1=\"60\" y1=\"8\" x2=\"60\" y2=\"112\"/><line x1=\"8\" y1=\"60\" x2=\"60\" y2=\"60\"/><line x1=\"60\" y1=\"34\" x2=\"112\" y2=\"34\"/><line x1=\"60\" y1=\"86\" x2=\"112\" y2=\"86\"/></g><g font-family=\"system-ui,sans-serif\" font-weight=\"700\" font-size=\"14\" text-anchor=\"middle\" fill=\"var(--ink)\"><text x=\"21\" y=\"26\">4</text><text x=\"47\" y=\"52\">4</text><text x=\"73\" y=\"26\">2</text><text x=\"99\" y=\"26\">2</text><text x=\"21\" y=\"104\">4</text><text x=\"73\" y=\"78\">4</text><text x=\"73\" y=\"104\">2</text></g></svg>",
    "flip": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"8\" y=\"8\" width=\"30\" height=\"30\" rx=\"6\" fill=\"#f5b82e\"/><rect x=\"45\" y=\"8\" width=\"30\" height=\"30\" rx=\"6\" fill=\"#25323d\"/><rect x=\"82\" y=\"8\" width=\"30\" height=\"30\" rx=\"6\" fill=\"#f5b82e\"/><rect x=\"8\" y=\"45\" width=\"30\" height=\"30\" rx=\"6\" fill=\"#25323d\"/><rect x=\"45\" y=\"45\" width=\"30\" height=\"30\" rx=\"6\" fill=\"#f5b82e\"/><rect x=\"82\" y=\"45\" width=\"30\" height=\"30\" rx=\"6\" fill=\"#25323d\"/><rect x=\"8\" y=\"82\" width=\"30\" height=\"30\" rx=\"6\" fill=\"#f5b82e\"/><rect x=\"45\" y=\"82\" width=\"30\" height=\"30\" rx=\"6\" fill=\"#f5b82e\"/><rect x=\"82\" y=\"82\" width=\"30\" height=\"30\" rx=\"6\" fill=\"#25323d\"/></svg>",
    "flood": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"8\" y=\"8\" width=\"52\" height=\"52\" rx=\"4\" fill=\"#3b82f6\"/><rect x=\"60\" y=\"8\" width=\"26\" height=\"26\" fill=\"#3b82f6\"/><rect x=\"86\" y=\"8\" width=\"26\" height=\"26\" fill=\"#ef4444\"/><rect x=\"60\" y=\"34\" width=\"26\" height=\"26\" fill=\"#f59e0b\"/><rect x=\"86\" y=\"34\" width=\"26\" height=\"26\" fill=\"#10b981\"/><rect x=\"8\" y=\"60\" width=\"26\" height=\"26\" fill=\"#3b82f6\"/><rect x=\"34\" y=\"60\" width=\"26\" height=\"26\" fill=\"#10b981\"/><rect x=\"60\" y=\"60\" width=\"26\" height=\"26\" fill=\"#8b5cf6\"/><rect x=\"86\" y=\"60\" width=\"26\" height=\"26\" fill=\"#f59e0b\"/><rect x=\"8\" y=\"86\" width=\"26\" height=\"26\" fill=\"#ef4444\"/><rect x=\"34\" y=\"86\" width=\"26\" height=\"26\" fill=\"#8b5cf6\"/><rect x=\"60\" y=\"86\" width=\"26\" height=\"26\" fill=\"#ec4899\"/><rect x=\"86\" y=\"86\" width=\"26\" height=\"26\" fill=\"#ef4444\"/><rect x=\"8\" y=\"8\" width=\"104\" height=\"104\" rx=\"8\" fill=\"none\" stroke=\"var(--ink)\" stroke-width=\"2.4\"/></svg>",
    "galaxies": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"0\" y=\"0\" width=\"60\" height=\"60\" fill=\"var(--wash)\" opacity=\"0.7\"/><rect x=\"60\" y=\"60\" width=\"60\" height=\"60\" fill=\"var(--wash)\" opacity=\"0.7\"/><rect x=\"60\" y=\"0\" width=\"60\" height=\"60\" fill=\"var(--match)\" opacity=\"0.5\"/><rect x=\"0\" y=\"60\" width=\"60\" height=\"60\" fill=\"var(--match)\" opacity=\"0.5\"/><path d=\"M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120\" stroke=\"var(--line)\" stroke-width=\"1\"/><path d=\"M60 0v120M0 60h120\" stroke=\"var(--ink)\" stroke-width=\"3\"/><circle cx=\"30\" cy=\"30\" r=\"6.5\" fill=\"var(--surface)\" stroke=\"var(--accent)\" stroke-width=\"2.4\"/><circle cx=\"90\" cy=\"30\" r=\"6.5\" fill=\"var(--surface)\" stroke=\"var(--accent)\" stroke-width=\"2.4\"/><circle cx=\"30\" cy=\"90\" r=\"6.5\" fill=\"var(--surface)\" stroke=\"var(--accent)\" stroke-width=\"2.4\"/><circle cx=\"90\" cy=\"90\" r=\"6.5\" fill=\"var(--surface)\" stroke=\"var(--accent)\" stroke-width=\"2.4\"/></svg>",
    "gear": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><g transform=\"matrix(.8 .4 -.8 .4 60 8)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#1874ee\"/><path d=\"M0 20H60M0 40H60M20 0V60M40 0V60M20 20 40 40M40 20 20 40\" fill=\"none\"/></g><g transform=\"matrix(.8 .4 0 .95 12 32)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#f8fafc\"/><path d=\"M0 20H60M0 40H60M20 0V60M40 0V60M20 20 40 40M40 20 20 40\" fill=\"none\"/></g><g transform=\"matrix(.8 -.4 0 .95 60 56)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#ef4248\"/><path d=\"M0 20H60M0 40H60M20 0V60M40 0V60M20 20 40 40M40 20 20 40\" fill=\"none\"/></g></svg>",
    "gearball": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><g stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><circle cx=\"60\" cy=\"60\" r=\"46\" fill=\"#f8fafc\"/><path d=\"M16 46 A46 46 0 0 1 104 46 Q60 66 16 46 Z\" fill=\"#1874ee\"/><path d=\"M60 56 Q96 52 104 46 A46 46 0 0 1 60 106 Z\" fill=\"#ef4248\"/><path d=\"M16 46 Q60 66 104 46 M18 76 Q60 92 102 76\" fill=\"none\"/><path d=\"M60 14 V106 M34 22 Q44 60 34 98 M86 22 Q76 60 86 98\" fill=\"none\"/><circle cx=\"60\" cy=\"60\" r=\"46\" fill=\"none\"/></g></svg>",
    "gearcyl": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><g stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><path d=\"M22 36 V84 A38 17 0 0 0 98 84 V36 Z\" fill=\"#f8fafc\"/><path d=\"M60 53 V101 A38 17 0 0 0 98 84 V36 A38 17 0 0 1 60 53 Z\" fill=\"#ef4248\"/><path d=\"M22 36 V84 A38 17 0 0 0 42 98 V50 A38 17 0 0 1 22 36 Z\" fill=\"#1874ee\"/><ellipse cx=\"60\" cy=\"36\" rx=\"38\" ry=\"17\" fill=\"#1874ee\"/><path d=\"M22 36 H98 M60 19 V53 M33 24 L87 48 M33 48 L87 24\" fill=\"none\"/><path d=\"M22 53 A38 17 0 0 0 98 53 M22 70 A38 17 0 0 0 98 70\" fill=\"none\"/><path d=\"M42 50 V98 M78 50 V98\" fill=\"none\"/></g></svg>",
    "hexcells": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><polygon points=\"77.4,60.0 68.7,75.1 51.3,75.1 42.6,60.0 51.3,44.9 68.7,44.9\" fill=\"#34434b\" stroke=\"#243036\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><text x=\"60.0\" y=\"60.5\" text-anchor=\"middle\" dominant-baseline=\"central\" font-size=\"10.5\" font-weight=\"700\" fill=\"#ffffff\" font-family=\"system-ui,sans-serif\">{3}</text><polygon points=\"77.4,27.1 68.7,42.2 51.3,42.2 42.6,27.1 51.3,12.0 68.7,12.0\" fill=\"#f0a524\" stroke=\"#c78110\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><polygon points=\"105.9,43.5 97.2,58.6 79.8,58.6 71.1,43.5 79.8,28.5 97.2,28.5\" fill=\"#189ee6\" stroke=\"#0d7bb8\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><polygon points=\"105.9,76.5 97.2,91.5 79.8,91.5 71.1,76.5 79.8,61.4 97.2,61.4\" fill=\"#189ee6\" stroke=\"#0d7bb8\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><polygon points=\"102.3,76.5 95.4,88.4 81.6,88.4 74.7,76.5 81.6,64.5 95.4,64.5\" fill=\"none\" stroke=\"rgba(255,255,255,0.55)\" stroke-width=\"1.2\" stroke-dasharray=\"2.5 2\"/><text x=\"88.5\" y=\"77.0\" text-anchor=\"middle\" dominant-baseline=\"central\" font-size=\"12\" font-weight=\"700\" fill=\"#ffffff\" font-family=\"system-ui,sans-serif\">2</text><polygon points=\"77.4,92.9 68.7,108.0 51.3,108.0 42.6,92.9 51.3,77.8 68.7,77.8\" fill=\"#189ee6\" stroke=\"#0d7bb8\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><polygon points=\"48.9,76.5 40.2,91.5 22.8,91.5 14.1,76.5 22.8,61.4 40.2,61.4\" fill=\"#f0a524\" stroke=\"#c78110\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><polygon points=\"48.9,43.5 40.2,58.6 22.8,58.6 14.1,43.5 22.8,28.5 40.2,28.5\" fill=\"#34434b\" stroke=\"#243036\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><text x=\"31.5\" y=\"44.0\" text-anchor=\"middle\" dominant-baseline=\"central\" font-size=\"12\" font-weight=\"700\" fill=\"#ffffff\" font-family=\"system-ui,sans-serif\">1</text></svg>",
    "islands": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"30\" y=\"0\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"0\" y=\"30\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"30\" y=\"30\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"60\" y=\"30\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"60\" y=\"60\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"90\" y=\"60\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"30\" y=\"90\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"60\" y=\"90\" width=\"30\" height=\"30\" fill=\"#25323d\"/><path d=\"M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120\" stroke=\"var(--line)\" stroke-width=\"1.2\"/><g font-size=\"16\" font-weight=\"700\" text-anchor=\"middle\" fill=\"var(--ink)\" font-family=\"system-ui,sans-serif\"><text x=\"15\" y=\"21\">1</text><text x=\"75\" y=\"21\">3</text><text x=\"15\" y=\"81\">3</text><text x=\"105\" y=\"111\">1</text></g><circle cx=\"105\" cy=\"15\" r=\"3.5\" fill=\"var(--accent)\"/><circle cx=\"105\" cy=\"45\" r=\"3.5\" fill=\"var(--accent)\"/><circle cx=\"45\" cy=\"75\" r=\"3.5\" fill=\"var(--accent)\"/><circle cx=\"15\" cy=\"105\" r=\"3.5\" fill=\"var(--accent)\"/></svg>",
    "jigsaw": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"8\" y=\"8\" width=\"104\" height=\"104\" rx=\"10\" fill=\"var(--surface)\" stroke=\"var(--grid)\" stroke-width=\"2.4\"/><path d=\"M8 8h52v26H34v26H8z\" fill=\"var(--wash)\"/><path d=\"M60 8h52v52H86V34H60z\" fill=\"var(--match)\" opacity=\"0.6\"/><path d=\"M8 60h52v52H8z\" fill=\"var(--match)\" opacity=\"0.45\"/><path d=\"M60 60h52v52H60z\" fill=\"var(--wash)\" opacity=\"0.8\"/><path d=\"M60 8v26H34v26H8 M60 34h26v26h26 M60 60v52\" fill=\"none\" stroke=\"var(--grid)\" stroke-width=\"2.4\"/><g font-family=\"system-ui,sans-serif\" font-size=\"13\" font-weight=\"700\" text-anchor=\"middle\" fill=\"var(--ink)\"><text x=\"21\" y=\"26\">4</text><text x=\"47\" y=\"26\">7</text><text x=\"98\" y=\"26\">2</text><text x=\"73\" y=\"52\" fill=\"var(--accent)\">9</text><text x=\"21\" y=\"78\">1</text><text x=\"47\" y=\"102\">8</text><text x=\"98\" y=\"102\">5</text></g></svg>",
    "knights": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"10\" y=\"14\" width=\"100\" height=\"42\" rx=\"9\" fill=\"rgba(59,130,246,0.18)\" stroke=\"#3b82f6\" stroke-width=\"2\"/><rect x=\"10\" y=\"64\" width=\"100\" height=\"42\" rx=\"9\" fill=\"rgba(239,68,68,0.18)\" stroke=\"#ef4444\" stroke-width=\"2\"/><circle cx=\"28\" cy=\"35\" r=\"10\" fill=\"#3b82f6\"/><text x=\"28\" y=\"39\" text-anchor=\"middle\" font-size=\"12\" font-weight=\"800\" fill=\"#fff\">T</text><rect x=\"46\" y=\"28\" width=\"52\" height=\"5\" rx=\"2.5\" fill=\"var(--ink)\" opacity=\"0.75\"/><rect x=\"46\" y=\"38\" width=\"36\" height=\"4\" rx=\"2\" fill=\"var(--muted)\" opacity=\"0.65\"/><circle cx=\"28\" cy=\"85\" r=\"10\" fill=\"#ef4444\"/><text x=\"28\" y=\"89\" text-anchor=\"middle\" font-size=\"12\" font-weight=\"800\" fill=\"#fff\">F</text><rect x=\"46\" y=\"78\" width=\"52\" height=\"5\" rx=\"2.5\" fill=\"var(--ink)\" opacity=\"0.75\"/><rect x=\"46\" y=\"88\" width=\"42\" height=\"4\" rx=\"2\" fill=\"var(--muted)\" opacity=\"0.65\"/></svg>",
    "lightup": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"0\" y=\"0\" width=\"30\" height=\"30\" fill=\"rgba(245,184,46,0.28)\"/><rect x=\"30\" y=\"0\" width=\"30\" height=\"30\" fill=\"rgba(245,184,46,0.28)\"/><rect x=\"60\" y=\"0\" width=\"30\" height=\"30\" fill=\"rgba(245,184,46,0.28)\"/><rect x=\"90\" y=\"0\" width=\"30\" height=\"30\" fill=\"rgba(245,184,46,0.28)\"/><rect x=\"0\" y=\"30\" width=\"30\" height=\"30\" fill=\"rgba(245,184,46,0.28)\"/><rect x=\"0\" y=\"60\" width=\"30\" height=\"30\" fill=\"rgba(245,184,46,0.28)\"/><rect x=\"60\" y=\"60\" width=\"30\" height=\"30\" fill=\"rgba(245,184,46,0.28)\"/><rect x=\"90\" y=\"60\" width=\"30\" height=\"30\" fill=\"rgba(245,184,46,0.28)\"/><rect x=\"30\" y=\"30\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"90\" y=\"90\" width=\"30\" height=\"30\" fill=\"#25323d\"/><text x=\"45\" y=\"51\" text-anchor=\"middle\" font-size=\"18\" font-weight=\"700\" fill=\"#f8fafc\">2</text><text x=\"105\" y=\"111\" text-anchor=\"middle\" font-size=\"18\" font-weight=\"700\" fill=\"#f8fafc\">1</text><circle cx=\"15\" cy=\"15\" r=\"8.5\" fill=\"#f5b82e\" stroke=\"#b45309\" stroke-width=\"1.6\"/><circle cx=\"75\" cy=\"75\" r=\"8.5\" fill=\"#f5b82e\" stroke=\"#b45309\" stroke-width=\"1.6\"/><path d=\"M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120\" stroke=\"var(--line)\" stroke-width=\"1.4\"/></svg>",
    "loopy": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><path d=\"M20 20h80v80H20z M46.7 20v80 M73.3 20v80 M20 46.7h80 M20 73.3h80\" stroke=\"var(--line)\" stroke-width=\"1.2\" stroke-dasharray=\"2 3\" fill=\"none\"/><path d=\"M20 20 L73.3 20 L73.3 46.7 L100 46.7 L100 100 L46.7 100 L46.7 73.3 L20 73.3 Z\" fill=\"none\" stroke=\"var(--accent)\" stroke-width=\"4.5\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><text x=\"33.3\" y=\"39\" text-anchor=\"middle\" font-size=\"15\" font-weight=\"700\" fill=\"var(--ink)\">2</text><text x=\"60\" y=\"39\" text-anchor=\"middle\" font-size=\"15\" font-weight=\"700\" fill=\"var(--ink)\">2</text><text x=\"86.7\" y=\"66\" text-anchor=\"middle\" font-size=\"15\" font-weight=\"700\" fill=\"var(--ink)\">2</text><text x=\"60\" y=\"92\" text-anchor=\"middle\" font-size=\"15\" font-weight=\"700\" fill=\"var(--ink)\">2</text><text x=\"86.7\" y=\"39\" text-anchor=\"middle\" font-size=\"15\" font-weight=\"700\" fill=\"var(--muted)\">1</text><g fill=\"var(--ink)\"><circle cx=\"20\" cy=\"20\" r=\"3\"/><circle cx=\"46.7\" cy=\"20\" r=\"3\"/><circle cx=\"73.3\" cy=\"20\" r=\"3\"/><circle cx=\"100\" cy=\"20\" r=\"3\"/><circle cx=\"20\" cy=\"46.7\" r=\"3\"/><circle cx=\"46.7\" cy=\"46.7\" r=\"3\"/><circle cx=\"73.3\" cy=\"46.7\" r=\"3\"/><circle cx=\"100\" cy=\"46.7\" r=\"3\"/><circle cx=\"20\" cy=\"73.3\" r=\"3\"/><circle cx=\"46.7\" cy=\"73.3\" r=\"3\"/><circle cx=\"73.3\" cy=\"73.3\" r=\"3\"/><circle cx=\"100\" cy=\"73.3\" r=\"3\"/><circle cx=\"20\" cy=\"100\" r=\"3\"/><circle cx=\"46.7\" cy=\"100\" r=\"3\"/><circle cx=\"73.3\" cy=\"100\" r=\"3\"/><circle cx=\"100\" cy=\"100\" r=\"3\"/></g></svg>",
    "magnets": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"12\" y=\"18\" width=\"44\" height=\"24\" rx=\"5\" fill=\"#ef4444\" opacity=\"0.85\"/><rect x=\"56\" y=\"18\" width=\"44\" height=\"24\" rx=\"5\" fill=\"#3b82f6\" opacity=\"0.85\"/><rect x=\"12\" y=\"48\" width=\"44\" height=\"24\" rx=\"5\" fill=\"#3b82f6\" opacity=\"0.85\"/><rect x=\"56\" y=\"48\" width=\"44\" height=\"24\" rx=\"5\" fill=\"#ef4444\" opacity=\"0.85\"/><rect x=\"12\" y=\"78\" width=\"88\" height=\"24\" rx=\"5\" fill=\"var(--key)\" stroke=\"var(--line)\" stroke-width=\"1.5\"/><g font-size=\"16\" font-weight=\"800\" text-anchor=\"middle\" fill=\"#ffffff\" font-family=\"system-ui,sans-serif\"><text x=\"34\" y=\"35\">+</text><text x=\"78\" y=\"35\">−</text><text x=\"34\" y=\"65\">−</text><text x=\"78\" y=\"65\">+</text></g><text x=\"56\" y=\"95\" font-size=\"13\" font-weight=\"700\" text-anchor=\"middle\" fill=\"var(--muted)\" font-family=\"system-ui,sans-serif\">×</text></svg>",
    "map": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"8\" y=\"8\" width=\"52\" height=\"44\" rx=\"4\" fill=\"#ef4444\" opacity=\"0.82\"/><rect x=\"60\" y=\"8\" width=\"52\" height=\"60\" rx=\"4\" fill=\"#3b82f6\" opacity=\"0.82\"/><rect x=\"8\" y=\"52\" width=\"52\" height=\"60\" rx=\"4\" fill=\"#10b981\" opacity=\"0.82\"/><rect x=\"60\" y=\"68\" width=\"52\" height=\"44\" rx=\"4\" fill=\"#f59e0b\" opacity=\"0.85\"/><path d=\"M60 8v104M8 52h52M60 68h52\" stroke=\"var(--ink)\" stroke-width=\"2.6\"/><rect x=\"8\" y=\"8\" width=\"104\" height=\"104\" rx=\"6\" fill=\"none\" stroke=\"var(--ink)\" stroke-width=\"2.6\"/><circle cx=\"34\" cy=\"30\" r=\"4\" fill=\"#ffffff\"/><circle cx=\"86\" cy=\"90\" r=\"4\" fill=\"#ffffff\"/></svg>",
    "mastermorphix": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><g stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><path d=\"M60 11 Q20 33 14 78 Q38 103 66 108 Q64 58 60 11 Z\" fill=\"#ffdb19\"/><path d=\"M60 11 Q100 33 106 78 Q88 101 66 108 Q64 58 60 11 Z\" fill=\"#1874ee\"/><path d=\"M14 78 Q42 114 66 108 Q92 103 106 78 Q86 96 66 108 Q38 103 14 78 Z\" fill=\"#ef4248\"/><path d=\"M29 44 Q46 53 63 54 M19 67 Q42 79 65 82\" fill=\"none\"/><path d=\"M91 44 Q77 53 63 54 M101 67 Q83 79 65 82\" fill=\"none\"/><path d=\"M40 24 Q33 58 34 95 M52 17 Q49 59 51 104\" fill=\"none\"/><path d=\"M80 24 Q87 58 86 95 M68 17 Q71 59 73 104\" fill=\"none\"/></g></svg>",
    "megaminx": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><g stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><polygon points=\"60.0,12.0 105.7,45.2 88.2,98.8 31.8,98.8 14.3,45.2\" fill=\"#17222e\"/><polygon points=\"60.0,22.0 79.0,35.8 71.8,58.2 48.2,58.2 41.0,35.8\" fill=\"#f8fafc\"/><polygon points=\"41,49 60,62 49,88 24,78 24,54\" fill=\"#0eba79\"/><polygon points=\"79,49 96,54 96,78 71,88 60,62\" fill=\"#ef4248\"/><polygon points=\"49,88 71,88 60,108\" fill=\"#ffdb19\"/><polygon points=\"60,14 41,24 24,54 41,49\" fill=\"#a855f7\"/><polygon points=\"60,14 79,24 96,54 79,49\" fill=\"#1874ee\"/><polygon points=\"60.0,33.0 68.6,39.2 65.3,49.3 54.7,49.3 51.4,39.2\" fill=\"#f8fafc\"/></g></svg>",
    "mines": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"8\" y=\"8\" width=\"104\" height=\"104\" rx=\"10\" fill=\"var(--surface)\" stroke=\"var(--line)\" stroke-width=\"2\"/><rect x=\"10\" y=\"10\" width=\"25\" height=\"25\" fill=\"var(--key)\"/><rect x=\"35\" y=\"10\" width=\"25\" height=\"25\" fill=\"var(--key)\"/><rect x=\"10\" y=\"35\" width=\"25\" height=\"25\" fill=\"var(--key)\"/><rect x=\"85\" y=\"85\" width=\"25\" height=\"25\" fill=\"var(--key)\"/><path d=\"M35 10v100M60 10v100M85 10v100M10 35h100M10 60h100M10 85h100\" stroke=\"var(--line)\" stroke-width=\"1.2\"/><path d=\"M22 16v13M22 16l9 3.5-9 3.5z\" fill=\"#f76145\" stroke=\"#d84934\" stroke-width=\"1.4\"/><g font-family=\"system-ui,sans-serif\" font-size=\"14\" font-weight=\"800\" text-anchor=\"middle\"><text x=\"72.5\" y=\"27\" fill=\"#2563eb\">1</text><text x=\"47.5\" y=\"52\" fill=\"#16a34a\">2</text><text x=\"72.5\" y=\"52\" fill=\"#2563eb\">1</text><text x=\"47.5\" y=\"77\" fill=\"#dc2626\">3</text><text x=\"72.5\" y=\"77\" fill=\"#16a34a\">2</text></g><circle cx=\"97.5\" cy=\"97.5\" r=\"6\" fill=\"var(--ink)\"/></svg>",
    "mirror": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><g transform=\"matrix(.8 .4 -.8 .4 60 8)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#e6edf5\"/><path d=\"M0 14H60M0 38H60M15 0V60M40 0V60\" fill=\"none\"/></g><g transform=\"matrix(.8 .4 0 .95 12 32)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#cbd7e6\"/><path d=\"M0 14H60M0 38H60M15 0V60M40 0V60\" fill=\"none\"/></g><g transform=\"matrix(.8 -.4 0 .95 60 56)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#b7c7db\"/><path d=\"M0 14H60M0 38H60M15 0V60M40 0V60\" fill=\"none\"/></g></svg>",
    "mosaic": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"0\" y=\"0\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"30\" y=\"0\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"0\" y=\"30\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"60\" y=\"30\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"30\" y=\"60\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"60\" y=\"60\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"90\" y=\"60\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"60\" y=\"90\" width=\"30\" height=\"30\" fill=\"#25323d\"/><path d=\"M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120\" stroke=\"var(--line)\" stroke-width=\"1.2\"/><g font-size=\"16\" font-weight=\"700\" text-anchor=\"middle\" font-family=\"system-ui,sans-serif\"><text x=\"15\" y=\"21\" fill=\"#f8fafc\">3</text><text x=\"45\" y=\"51\" fill=\"var(--ink)\">5</text><text x=\"75\" y=\"81\" fill=\"#f8fafc\">5</text><text x=\"105\" y=\"21\" fill=\"var(--ink)\">1</text><text x=\"15\" y=\"111\" fill=\"var(--ink)\">1</text></g></svg>",
    "net": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><path d=\"M40 0v120M80 0v120M0 40h120M0 80h120\" stroke=\"var(--line)\" stroke-width=\"1\"/><g stroke=\"var(--accent)\" stroke-width=\"5\" stroke-linecap=\"round\" fill=\"none\"><path d=\"M60 60V20M60 60h40M60 60H20M60 60v40\"/><path d=\"M20 60V20M100 60v40\"/></g><rect x=\"50\" y=\"50\" width=\"20\" height=\"20\" rx=\"5\" fill=\"#f59e0b\" stroke=\"#b45309\" stroke-width=\"1.5\"/><circle cx=\"20\" cy=\"20\" r=\"7\" fill=\"var(--accent)\"/><circle cx=\"60\" cy=\"20\" r=\"7\" fill=\"var(--accent)\"/><circle cx=\"60\" cy=\"100\" r=\"7\" fill=\"var(--accent)\"/><circle cx=\"100\" cy=\"100\" r=\"7\" fill=\"var(--accent)\"/></svg>",
    "nonogram-color": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"26\" y=\"26\" width=\"84\" height=\"84\" rx=\"8\" fill=\"var(--surface)\" stroke=\"var(--line)\" stroke-width=\"2\"/><rect x=\"44\" y=\"30\" width=\"14\" height=\"14\" rx=\"2\" fill=\"#e5484d\"/><rect x=\"76\" y=\"30\" width=\"14\" height=\"14\" rx=\"2\" fill=\"#e5484d\"/><rect x=\"30\" y=\"46\" width=\"76\" height=\"14\" rx=\"2\" fill=\"#e5484d\"/><rect x=\"30\" y=\"62\" width=\"76\" height=\"14\" rx=\"2\" fill=\"#f5c418\"/><rect x=\"44\" y=\"78\" width=\"46\" height=\"14\" rx=\"2\" fill=\"#2b7de9\"/><rect x=\"60\" y=\"94\" width=\"14\" height=\"14\" rx=\"2\" fill=\"#8e4ec6\"/><g font-size=\"10\" font-weight=\"700\" text-anchor=\"middle\" font-family=\"system-ui,sans-serif\"><text x=\"16\" y=\"56\" fill=\"#e5484d\">5</text><text x=\"16\" y=\"72\" fill=\"#d99b00\">5</text><text x=\"16\" y=\"88\" fill=\"#2b7de9\">3</text></g></svg>",
    "nonogram": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"26\" y=\"26\" width=\"84\" height=\"84\" rx=\"8\" fill=\"var(--surface)\" stroke=\"var(--line)\" stroke-width=\"2\"/><g fill=\"var(--ink)\"><rect x=\"44\" y=\"30\" width=\"14\" height=\"14\" rx=\"2\"/><rect x=\"76\" y=\"30\" width=\"14\" height=\"14\" rx=\"2\"/><rect x=\"30\" y=\"46\" width=\"14\" height=\"14\" rx=\"2\"/><rect x=\"44\" y=\"46\" width=\"14\" height=\"14\" rx=\"2\"/><rect x=\"60\" y=\"46\" width=\"14\" height=\"14\" rx=\"2\"/><rect x=\"76\" y=\"46\" width=\"14\" height=\"14\" rx=\"2\"/><rect x=\"92\" y=\"46\" width=\"14\" height=\"14\" rx=\"2\"/><rect x=\"30\" y=\"62\" width=\"14\" height=\"14\" rx=\"2\"/><rect x=\"44\" y=\"62\" width=\"14\" height=\"14\" rx=\"2\"/><rect x=\"60\" y=\"62\" width=\"14\" height=\"14\" rx=\"2\"/><rect x=\"76\" y=\"62\" width=\"14\" height=\"14\" rx=\"2\"/><rect x=\"92\" y=\"62\" width=\"14\" height=\"14\" rx=\"2\"/><rect x=\"44\" y=\"78\" width=\"14\" height=\"14\" rx=\"2\"/><rect x=\"60\" y=\"78\" width=\"14\" height=\"14\" rx=\"2\"/><rect x=\"76\" y=\"78\" width=\"14\" height=\"14\" rx=\"2\"/><rect x=\"60\" y=\"94\" width=\"14\" height=\"14\" rx=\"2\"/></g><g font-size=\"10\" font-weight=\"700\" fill=\"var(--muted)\" text-anchor=\"middle\" font-family=\"system-ui,sans-serif\"><text x=\"51\" y=\"20\">3</text><text x=\"67\" y=\"20\">4</text><text x=\"83\" y=\"20\">3</text><text x=\"16\" y=\"56\">5</text><text x=\"16\" y=\"72\">5</text><text x=\"16\" y=\"88\">3</text></g></svg>",
    "palisade": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"10\" y=\"10\" width=\"100\" height=\"100\" rx=\"8\" fill=\"var(--surface)\" stroke=\"var(--ink)\" stroke-width=\"2.6\"/><g stroke=\"var(--line)\" stroke-width=\"1.2\"><line x1=\"35\" y1=\"10\" x2=\"35\" y2=\"110\"/><line x1=\"60\" y1=\"10\" x2=\"60\" y2=\"110\"/><line x1=\"85\" y1=\"10\" x2=\"85\" y2=\"110\"/><line x1=\"10\" y1=\"35\" x2=\"110\" y2=\"35\"/><line x1=\"10\" y1=\"60\" x2=\"110\" y2=\"60\"/><line x1=\"10\" y1=\"85\" x2=\"110\" y2=\"85\"/></g><path d=\"M60 10V60H10 M60 60H110 M60 60V110\" fill=\"none\" stroke=\"var(--accent)\" stroke-width=\"3.6\" stroke-linecap=\"round\"/><g font-family=\"system-ui,sans-serif\" font-weight=\"700\" font-size=\"14\" text-anchor=\"middle\" fill=\"var(--ink)\"><text x=\"22\" y=\"28\">2</text><text x=\"97\" y=\"53\">2</text><text x=\"47\" y=\"78\">2</text><text x=\"72\" y=\"103\">2</text></g></svg>",
    "pearl": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><path d=\"M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120\" stroke=\"var(--line)\" stroke-width=\"1\"/><path d=\"M15 15 L105 15 L105 105 L45 105 L45 75 L15 75 Z\" fill=\"none\" stroke=\"var(--accent)\" stroke-width=\"4.5\" stroke-linejoin=\"round\"/><circle cx=\"15\" cy=\"15\" r=\"8.5\" fill=\"#1e293b\" stroke=\"#0f172a\" stroke-width=\"2\"/><circle cx=\"105\" cy=\"105\" r=\"8.5\" fill=\"#1e293b\" stroke=\"#0f172a\" stroke-width=\"2\"/><circle cx=\"60\" cy=\"15\" r=\"8.5\" fill=\"#ffffff\" stroke=\"#1e293b\" stroke-width=\"2.2\"/><circle cx=\"105\" cy=\"60\" r=\"8.5\" fill=\"#ffffff\" stroke=\"#1e293b\" stroke-width=\"2.2\"/><circle cx=\"15\" cy=\"45\" r=\"8.5\" fill=\"#ffffff\" stroke=\"#1e293b\" stroke-width=\"2.2\"/></svg>",
    "pyraminx": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><g stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><g transform=\"matrix(-.45 .79 .22 1.01 54 8)\"><path d=\"M0 0H100L0 100Z\" fill=\"#0eba79\"/><path d=\"M0 33.333333333333336H66.66666666666666M33.333333333333336 0V66.66666666666666M0 33.333333333333336L33.333333333333336 0M0 66.66666666666667H33.33333333333333M66.66666666666667 0V33.33333333333333M0 66.66666666666667L66.66666666666667 0\" fill=\"none\" vector-effect=\"non-scaling-stroke\"/></g><g transform=\"matrix(.22 1.01 .57 .73 54 8)\"><path d=\"M0 0H100L0 100Z\" fill=\"#ef4248\"/><path d=\"M0 33.333333333333336H66.66666666666666M33.333333333333336 0V66.66666666666666M0 33.333333333333336L33.333333333333336 0M0 66.66666666666667H33.33333333333333M66.66666666666667 0V33.33333333333333M0 66.66666666666667L66.66666666666667 0\" fill=\"none\" vector-effect=\"non-scaling-stroke\"/></g></g></svg>",
    "range": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"8\" y=\"8\" width=\"104\" height=\"104\" rx=\"10\" fill=\"var(--surface)\"/><g stroke=\"var(--line)\" stroke-width=\"1.5\"><line x1=\"34\" y1=\"8\" x2=\"34\" y2=\"112\"/><line x1=\"60\" y1=\"8\" x2=\"60\" y2=\"112\"/><line x1=\"86\" y1=\"8\" x2=\"86\" y2=\"112\"/><line x1=\"8\" y1=\"34\" x2=\"112\" y2=\"34\"/><line x1=\"8\" y1=\"60\" x2=\"112\" y2=\"60\"/><line x1=\"8\" y1=\"86\" x2=\"112\" y2=\"86\"/></g><rect x=\"35\" y=\"9\" width=\"24\" height=\"24\" rx=\"3\" fill=\"#25323d\"/><rect x=\"87\" y=\"35\" width=\"24\" height=\"24\" rx=\"3\" fill=\"#25323d\"/><rect x=\"9\" y=\"61\" width=\"24\" height=\"24\" rx=\"3\" fill=\"#25323d\"/><rect x=\"61\" y=\"87\" width=\"24\" height=\"24\" rx=\"3\" fill=\"#25323d\"/><g font-family=\"system-ui,sans-serif\" font-weight=\"700\" font-size=\"14\" text-anchor=\"middle\" fill=\"var(--ink)\"><text x=\"21\" y=\"26\">2</text><text x=\"73\" y=\"52\">4</text><text x=\"47\" y=\"78\">5</text><text x=\"99\" y=\"104\">2</text></g></svg>",
    "rectangles": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"0\" y=\"0\" width=\"60\" height=\"40\" fill=\"rgba(59,130,246,0.22)\"/><rect x=\"60\" y=\"0\" width=\"60\" height=\"80\" fill=\"rgba(16,185,129,0.22)\"/><rect x=\"0\" y=\"40\" width=\"60\" height=\"80\" fill=\"rgba(245,158,11,0.24)\"/><rect x=\"60\" y=\"80\" width=\"60\" height=\"40\" fill=\"rgba(168,85,247,0.22)\"/><path d=\"M30 0v120M60 0v120M90 0v120M0 40h120M0 80h120\" stroke=\"var(--line)\" stroke-width=\"1\"/><path d=\"M60 0v120M0 40h60M60 80h60\" stroke=\"var(--ink)\" stroke-width=\"2.6\"/><g font-size=\"16\" font-weight=\"700\" text-anchor=\"middle\" fill=\"var(--ink)\" font-family=\"system-ui,sans-serif\"><text x=\"15\" y=\"26\">2</text><text x=\"105\" y=\"66\">4</text><text x=\"45\" y=\"106\">4</text><text x=\"75\" y=\"106\">2</text></g></svg>",
    "signpost": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"0\" y=\"0\" width=\"40\" height=\"40\" fill=\"var(--wash)\" opacity=\"0.8\"/><rect x=\"40\" y=\"0\" width=\"40\" height=\"40\" fill=\"var(--wash)\" opacity=\"0.6\"/><rect x=\"80\" y=\"40\" width=\"40\" height=\"40\" fill=\"var(--wash)\" opacity=\"0.6\"/><rect x=\"80\" y=\"80\" width=\"40\" height=\"40\" fill=\"rgba(245,184,46,0.28)\"/><path d=\"M40 0v120M80 0v120M0 40h120M0 80h120\" stroke=\"var(--line)\" stroke-width=\"1.2\"/><g font-size=\"14\" font-weight=\"800\" fill=\"var(--ink)\" font-family=\"system-ui,sans-serif\"><text x=\"10\" y=\"20\">1</text><text x=\"50\" y=\"20\">2</text><text x=\"90\" y=\"102\">9</text></g><g stroke=\"var(--accent)\" stroke-width=\"2.4\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M18 30h14m-4-4 4 4-4 4\"/><path d=\"M58 26l10 10m-5 0h5v-5\"/><path d=\"M98 60v12m-4-4 4 4 4-4\"/></g></svg>",
    "singles": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"0\" y=\"0\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"60\" y=\"30\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"30\" y=\"90\" width=\"30\" height=\"30\" fill=\"#25323d\"/><rect x=\"90\" y=\"60\" width=\"30\" height=\"30\" fill=\"#25323d\"/><path d=\"M30 0v120M60 0v120M90 0v120M0 30h120M0 60h120M0 90h120\" stroke=\"var(--line)\" stroke-width=\"1.2\"/><circle cx=\"45\" cy=\"15\" r=\"10\" fill=\"none\" stroke=\"var(--accent)\" stroke-width=\"2\"/><circle cx=\"15\" cy=\"45\" r=\"10\" fill=\"none\" stroke=\"var(--accent)\" stroke-width=\"2\"/><g font-size=\"15\" font-weight=\"700\" text-anchor=\"middle\" fill=\"var(--ink)\" font-family=\"system-ui,sans-serif\"><text x=\"45\" y=\"21\">2</text><text x=\"75\" y=\"21\">3</text><text x=\"105\" y=\"21\">1</text><text x=\"15\" y=\"51\">3</text><text x=\"45\" y=\"51\">1</text><text x=\"105\" y=\"51\">4</text><text x=\"15\" y=\"81\">1</text><text x=\"45\" y=\"81\">4</text><text x=\"75\" y=\"81\">2</text><text x=\"15\" y=\"111\">4</text><text x=\"75\" y=\"111\">1</text><text x=\"105\" y=\"111\">2</text></g></svg>",
    "skewb": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><g transform=\"matrix(.8 .4 -.8 .4 60 8)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#f6faff\"/><path d=\"M30 0 60 30 30 60 0 30Z\" fill=\"none\"/></g><g transform=\"matrix(.8 .4 0 .95 12 32)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#0eba79\"/><path d=\"M30 0 60 30 30 60 0 30Z\" fill=\"none\"/></g><g transform=\"matrix(.8 -.4 0 .95 60 56)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#ef4248\"/><path d=\"M30 0 60 30 30 60 0 30Z\" fill=\"none\"/></g></svg>",
    "sq0": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><g transform=\"matrix(.8 .4 -.8 .4 60 8)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#f6faff\"/><path d=\"M22 0 38 60M0 38 60 22\" fill=\"none\"/></g><g transform=\"matrix(.8 .4 0 .95 12 32)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#0eba79\"/><path d=\"M0 20H60M0 40H60M38 0V60\" fill=\"none\"/></g><g transform=\"matrix(.8 -.4 0 .95 60 56)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#ef4248\"/><path d=\"M0 20H60M0 40H60M22 0V20M22 40V60\" fill=\"none\"/></g></svg>",
    "sq1": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><g transform=\"matrix(.8 .4 -.8 .4 60 8)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#f6faff\"/><path d=\"M22 0 38 60M38 0 22 60M0 22 60 38M0 38 60 22\" fill=\"none\"/></g><g transform=\"matrix(.8 .4 0 .95 12 32)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#0eba79\"/><path d=\"M0 20H60M0 40H60M22 0V20M38 0V20M22 40V60M38 40V60M38 20V40\" fill=\"none\"/></g><g transform=\"matrix(.8 -.4 0 .95 60 56)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#ef4248\"/><path d=\"M0 20H60M0 40H60M22 0V20M38 0V20M22 40V60M38 40V60\" fill=\"none\"/></g></svg>",
    "sq2": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><g transform=\"matrix(.8 .4 -.8 .4 60 8)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#f6faff\"/><path d=\"M22 0 38 60M38 0 22 60M0 22 60 38M0 38 60 22M0 0 60 60M60 0 0 60\" fill=\"none\"/></g><g transform=\"matrix(.8 .4 0 .95 12 32)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#0eba79\"/><path d=\"M0 20H60M0 40H60M22 0V20M38 0V20M22 40V60M38 40V60M10 0V20M50 0V20M10 40V60M50 40V60M38 20V40\" fill=\"none\"/></g><g transform=\"matrix(.8 -.4 0 .95 60 56)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#ef4248\"/><path d=\"M0 20H60M0 40H60M22 0V20M38 0V20M22 40V60M38 40V60M10 0V20M50 0V20M10 40V60M50 40V60\" fill=\"none\"/></g></svg>",
    "ssq": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><g transform=\"matrix(.8 .4 -.8 .4 60 8)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#f6faff\"/><path d=\"M22 0 38 60M38 0 22 60M0 22 60 38M0 38 60 22\" fill=\"none\"/><circle cx=\"30\" cy=\"30\" r=\"14\" fill=\"#f6faff\"/><path d=\"M22 18 38 42\" fill=\"none\"/></g><g transform=\"matrix(.8 .4 0 .95 12 32)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#0eba79\"/><path d=\"M0 20H60M0 40H60M22 0V20M38 0V20M22 40V60M38 40V60M38 20V40\" fill=\"none\"/></g><g transform=\"matrix(.8 -.4 0 .95 60 56)\" stroke=\"#17222e\" stroke-width=\"3\" stroke-linejoin=\"round\"><rect width=\"60\" height=\"60\" rx=\"2\" fill=\"#ef4248\"/><path d=\"M0 20H60M0 40H60M22 0V20M38 0V20M22 40V60M38 40V60\" fill=\"none\"/></g></svg>",
    "stars": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"0\" y=\"0\" width=\"60\" height=\"40\" fill=\"rgba(59,130,246,0.28)\"/><rect x=\"60\" y=\"0\" width=\"60\" height=\"60\" fill=\"rgba(16,185,129,0.26)\"/><rect x=\"0\" y=\"40\" width=\"60\" height=\"80\" fill=\"rgba(245,158,11,0.24)\"/><rect x=\"60\" y=\"60\" width=\"60\" height=\"60\" fill=\"rgba(168,85,247,0.26)\"/><path d=\"M60 0v120M0 40h60M60 60h60\" stroke=\"var(--ink)\" stroke-width=\"2.6\"/><polygon points=\"24,10 27,17 34,17 28,22 30,29 24,25 18,29 20,22 14,17 21,17\" fill=\"#f5b82e\" stroke=\"#b45309\" stroke-width=\"1.2\"/><polygon points=\"90,20 93,27 100,27 94,32 96,39 90,35 84,39 86,32 80,27 87,27\" fill=\"#f5b82e\" stroke=\"#b45309\" stroke-width=\"1.2\"/><polygon points=\"36,75 39,82 46,82 40,87 42,94 36,90 30,94 32,87 26,82 33,82\" fill=\"#f5b82e\" stroke=\"#b45309\" stroke-width=\"1.2\"/><polygon points=\"90,82 93,89 100,89 94,94 96,101 90,97 84,101 86,94 80,89 87,89\" fill=\"#f5b82e\" stroke=\"#b45309\" stroke-width=\"1.2\"/></svg>",
    "sudoku": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"8\" y=\"8\" width=\"104\" height=\"104\" rx=\"10\" fill=\"var(--surface)\" stroke=\"var(--grid)\" stroke-width=\"2.4\"/><path d=\"M42.7 8v104M77.3 8v104M8 42.7h104M8 77.3h104\" stroke=\"var(--grid)\" stroke-width=\"2\"/><path d=\"M25.3 8v104M60 8v104M94.7 8v104M8 25.3h104M8 60h104M8 94.7h104\" stroke=\"var(--line)\" stroke-width=\"0.9\"/><rect x=\"42.7\" y=\"42.7\" width=\"17.3\" height=\"17.3\" fill=\"var(--selected)\"/><g font-family=\"system-ui,sans-serif\" font-size=\"11\" font-weight=\"700\" text-anchor=\"middle\" fill=\"var(--ink)\"><text x=\"16.7\" y=\"20\">5</text><text x=\"34\" y=\"20\">3</text><text x=\"68.7\" y=\"20\">7</text><text x=\"16.7\" y=\"37\">6</text><text x=\"51.3\" y=\"37\">1</text><text x=\"68.7\" y=\"37\">9</text><text x=\"34\" y=\"55\">9</text><text x=\"51.3\" y=\"55\" fill=\"var(--accent)\">5</text><text x=\"103\" y=\"55\">6</text><text x=\"16.7\" y=\"72\">8</text><text x=\"68.7\" y=\"72\">6</text><text x=\"103\" y=\"72\">3</text><text x=\"51.3\" y=\"90\">8</text><text x=\"86\" y=\"90\">2</text><text x=\"103\" y=\"106\">9</text></g></svg>",
    "tents": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><text x=\"43\" y=\"20\" text-anchor=\"middle\" font-size=\"11\" font-weight=\"700\" fill=\"var(--muted)\">1</text><text x=\"69\" y=\"20\" text-anchor=\"middle\" font-size=\"11\" font-weight=\"700\" fill=\"var(--muted)\">0</text><text x=\"95\" y=\"20\" text-anchor=\"middle\" font-size=\"11\" font-weight=\"700\" fill=\"var(--muted)\">1</text><text x=\"19\" y=\"45\" text-anchor=\"middle\" font-size=\"11\" font-weight=\"700\" fill=\"var(--muted)\">1</text><text x=\"19\" y=\"71\" text-anchor=\"middle\" font-size=\"11\" font-weight=\"700\" fill=\"var(--muted)\">0</text><text x=\"19\" y=\"97\" text-anchor=\"middle\" font-size=\"11\" font-weight=\"700\" fill=\"var(--muted)\">1</text><rect x=\"30\" y=\"28\" width=\"78\" height=\"78\" rx=\"6\" fill=\"var(--surface)\" stroke=\"var(--line)\" stroke-width=\"2\"/><rect x=\"30\" y=\"54\" width=\"26\" height=\"26\" fill=\"rgba(46,139,87,0.16)\"/><rect x=\"56\" y=\"28\" width=\"26\" height=\"26\" fill=\"rgba(46,139,87,0.16)\"/><path d=\"M56 28v78M82 28v78M30 54h78M30 80h78\" stroke=\"var(--line)\" stroke-width=\"1.2\"/><polygon points=\"43,33 52,49 34,49\" fill=\"#e06d3b\"/><polygon points=\"69,59 78,74 60,74\" fill=\"#2e8b57\"/><polygon points=\"95,85 104,101 86,101\" fill=\"#e06d3b\"/><polygon points=\"69,85 78,100 60,100\" fill=\"#2e8b57\"/></svg>",
    "towers": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><g font-size=\"11\" font-weight=\"700\" text-anchor=\"middle\" fill=\"var(--muted)\" font-family=\"system-ui,sans-serif\"><text x=\"40\" y=\"18\">2</text><text x=\"60\" y=\"18\">1</text><text x=\"80\" y=\"18\">3</text><text x=\"18\" y=\"44\">2</text><text x=\"18\" y=\"64\">3</text><text x=\"18\" y=\"84\">1</text><text x=\"102\" y=\"44\">2</text><text x=\"102\" y=\"84\">2</text></g><rect x=\"28\" y=\"26\" width=\"64\" height=\"64\" rx=\"5\" fill=\"var(--surface)\" stroke=\"var(--ink)\" stroke-width=\"2\"/><path d=\"M49.3 26v64M70.7 26v64M28 47.3h64M28 68.7h64\" stroke=\"var(--line)\" stroke-width=\"1.2\"/><g font-size=\"15\" font-weight=\"700\" text-anchor=\"middle\" fill=\"var(--ink)\" font-family=\"system-ui,sans-serif\"><text x=\"38.7\" y=\"42\">2</text><text x=\"60\" y=\"42\" fill=\"var(--accent)\">3</text><text x=\"81.3\" y=\"42\">1</text><text x=\"38.7\" y=\"63\">1</text><text x=\"60\" y=\"63\">2</text><text x=\"81.3\" y=\"63\">3</text><text x=\"38.7\" y=\"85\">3</text><text x=\"60\" y=\"85\">1</text><text x=\"81.3\" y=\"85\">2</text></g></svg>",
    "tracks": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><path d=\"M20 20h80v80H20z M47 20v80M73 20v80M20 47h80M20 73h80\" stroke=\"var(--line)\" stroke-width=\"1.2\" fill=\"none\"/><path d=\"M6 33 H60 V60 H87 V87 H114\" fill=\"none\" stroke=\"var(--accent)\" stroke-width=\"5\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><g font-size=\"11\" font-weight=\"800\" text-anchor=\"middle\" fill=\"var(--ink)\" font-family=\"system-ui,sans-serif\"><text x=\"12\" y=\"24\">A</text><text x=\"108\" y=\"102\">B</text></g><g font-size=\"11\" font-weight=\"700\" text-anchor=\"middle\" fill=\"var(--muted)\" font-family=\"system-ui,sans-serif\"><text x=\"33\" y=\"14\">1</text><text x=\"60\" y=\"14\">2</text><text x=\"87\" y=\"14\">2</text><text x=\"110\" y=\"37\">2</text><text x=\"110\" y=\"64\">2</text><text x=\"110\" y=\"90\">1</text></g></svg>",
    "undead": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"20\" y=\"20\" width=\"80\" height=\"80\" rx=\"8\" fill=\"var(--surface)\" stroke=\"var(--ink)\" stroke-width=\"1.8\"/><g stroke=\"var(--line)\" stroke-width=\"1.2\"><line x1=\"47\" y1=\"20\" x2=\"47\" y2=\"100\"/><line x1=\"73\" y1=\"20\" x2=\"73\" y2=\"100\"/><line x1=\"20\" y1=\"47\" x2=\"100\" y2=\"47\"/><line x1=\"20\" y1=\"73\" x2=\"100\" y2=\"73\"/></g><g stroke=\"#38bdf8\" stroke-width=\"3.2\" stroke-linecap=\"round\"><line x1=\"25\" y1=\"42\" x2=\"42\" y2=\"25\"/><line x1=\"78\" y1=\"52\" x2=\"95\" y2=\"69\"/><line x1=\"52\" y1=\"95\" x2=\"69\" y2=\"78\"/></g><g font-family=\"system-ui,sans-serif\" font-weight=\"800\" font-size=\"14\" text-anchor=\"middle\"><text x=\"60\" y=\"38\" fill=\"#a78bfa\">G</text><text x=\"33\" y=\"65\" fill=\"#f43f5e\">V</text><text x=\"87\" y=\"92\" fill=\"#10b981\">Z</text></g><g font-family=\"system-ui,sans-serif\" font-weight=\"700\" font-size=\"11\" text-anchor=\"middle\" fill=\"var(--muted)\"><text x=\"33\" y=\"15\">2</text><text x=\"60\" y=\"15\">1</text><text x=\"87\" y=\"15\">1</text><text x=\"12\" y=\"37\">1</text><text x=\"12\" y=\"64\">2</text><text x=\"12\" y=\"90\">1</text><text x=\"108\" y=\"37\">2</text><text x=\"108\" y=\"64\">1</text><text x=\"108\" y=\"90\">2</text></g></svg>",
    "unequal": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><g fill=\"var(--surface)\" stroke=\"var(--line)\" stroke-width=\"1.8\"><rect x=\"12\" y=\"12\" width=\"26\" height=\"26\" rx=\"5\"/><rect x=\"47\" y=\"12\" width=\"26\" height=\"26\" rx=\"5\"/><rect x=\"82\" y=\"12\" width=\"26\" height=\"26\" rx=\"5\"/><rect x=\"12\" y=\"47\" width=\"26\" height=\"26\" rx=\"5\"/><rect x=\"47\" y=\"47\" width=\"26\" height=\"26\" rx=\"5\"/><rect x=\"82\" y=\"47\" width=\"26\" height=\"26\" rx=\"5\"/><rect x=\"12\" y=\"82\" width=\"26\" height=\"26\" rx=\"5\"/><rect x=\"47\" y=\"82\" width=\"26\" height=\"26\" rx=\"5\"/><rect x=\"82\" y=\"82\" width=\"26\" height=\"26\" rx=\"5\"/></g><g fill=\"none\" stroke=\"var(--accent)\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M40 21l4 4-4 4\"/><path d=\"M79 21l-4 4 4 4\"/><path d=\"M21 41l4 4 4-4\"/><path d=\"M56 79l4-4 4 4\"/></g><g font-size=\"14\" font-weight=\"700\" text-anchor=\"middle\" fill=\"var(--ink)\" font-family=\"system-ui,sans-serif\"><text x=\"25\" y=\"30\">3</text><text x=\"60\" y=\"30\" fill=\"var(--accent)\">1</text><text x=\"95\" y=\"30\">2</text><text x=\"60\" y=\"65\">3</text><text x=\"95\" y=\"100\">1</text></g></svg>",
    "unruly": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"4\" y=\"4\" width=\"26\" height=\"26\" rx=\"6\" fill=\"#2563eb\"/><rect x=\"34\" y=\"4\" width=\"26\" height=\"26\" rx=\"6\" fill=\"#f1efe6\" stroke=\"var(--line)\"/><rect x=\"64\" y=\"4\" width=\"26\" height=\"26\" rx=\"6\" fill=\"#2563eb\"/><rect x=\"94\" y=\"4\" width=\"22\" height=\"26\" rx=\"6\" fill=\"#f1efe6\" stroke=\"var(--line)\"/><rect x=\"4\" y=\"34\" width=\"26\" height=\"26\" rx=\"6\" fill=\"#f1efe6\" stroke=\"var(--line)\"/><rect x=\"34\" y=\"34\" width=\"26\" height=\"26\" rx=\"6\" fill=\"#2563eb\"/><rect x=\"64\" y=\"34\" width=\"26\" height=\"26\" rx=\"6\" fill=\"#f1efe6\" stroke=\"var(--line)\"/><rect x=\"94\" y=\"34\" width=\"22\" height=\"26\" rx=\"6\" fill=\"#2563eb\"/><rect x=\"4\" y=\"64\" width=\"26\" height=\"26\" rx=\"6\" fill=\"#2563eb\"/><rect x=\"34\" y=\"64\" width=\"26\" height=\"26\" rx=\"6\" fill=\"#2563eb\"/><rect x=\"64\" y=\"64\" width=\"26\" height=\"26\" rx=\"6\" fill=\"#f1efe6\" stroke=\"var(--line)\"/><rect x=\"94\" y=\"64\" width=\"22\" height=\"26\" rx=\"6\" fill=\"#f1efe6\" stroke=\"var(--line)\"/><rect x=\"4\" y=\"94\" width=\"26\" height=\"22\" rx=\"6\" fill=\"#f1efe6\" stroke=\"var(--line)\"/><rect x=\"34\" y=\"94\" width=\"26\" height=\"22\" rx=\"6\" fill=\"#f1efe6\" stroke=\"var(--line)\"/><rect x=\"64\" y=\"94\" width=\"26\" height=\"22\" rx=\"6\" fill=\"#2563eb\"/><rect x=\"94\" y=\"94\" width=\"22\" height=\"22\" rx=\"6\" fill=\"#2563eb\"/><g font-family=\"system-ui,sans-serif\" font-weight=\"800\" font-size=\"13\" text-anchor=\"middle\"><text x=\"17\" y=\"22\" fill=\"#ffffff\">1</text><text x=\"47\" y=\"22\" fill=\"#1e293b\">0</text><text x=\"77\" y=\"22\" fill=\"#ffffff\">1</text><text x=\"17\" y=\"52\" fill=\"#1e293b\">0</text><text x=\"47\" y=\"52\" fill=\"#ffffff\">1</text><text x=\"77\" y=\"52\" fill=\"#1e293b\">0</text><text x=\"17\" y=\"82\" fill=\"#ffffff\">1</text><text x=\"47\" y=\"82\" fill=\"#ffffff\">1</text><text x=\"77\" y=\"82\" fill=\"#1e293b\">0</text></g></svg>",
    "untangle": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><g stroke=\"var(--accent)\" stroke-width=\"2.4\" fill=\"none\"><line x1=\"60\" y1=\"18\" x2=\"22\" y2=\"52\"/><line x1=\"60\" y1=\"18\" x2=\"98\" y2=\"52\"/><line x1=\"60\" y1=\"18\" x2=\"60\" y2=\"62\"/><line x1=\"22\" y1=\"52\" x2=\"60\" y2=\"62\"/><line x1=\"98\" y1=\"52\" x2=\"60\" y2=\"62\"/><line x1=\"22\" y1=\"52\" x2=\"36\" y2=\"98\"/><line x1=\"98\" y1=\"52\" x2=\"84\" y2=\"98\"/><line x1=\"60\" y1=\"62\" x2=\"36\" y2=\"98\"/><line x1=\"60\" y1=\"62\" x2=\"84\" y2=\"98\"/><line x1=\"36\" y1=\"98\" x2=\"84\" y2=\"98\"/></g><g fill=\"var(--surface)\" stroke=\"var(--ink)\" stroke-width=\"2.4\"><circle cx=\"60\" cy=\"18\" r=\"7\"/><circle cx=\"22\" cy=\"52\" r=\"7\"/><circle cx=\"98\" cy=\"52\" r=\"7\"/><circle cx=\"60\" cy=\"62\" r=\"7\" fill=\"var(--accent)\"/><circle cx=\"36\" cy=\"98\" r=\"7\"/><circle cx=\"84\" cy=\"98\" r=\"7\"/></g></svg>",
    "zebra": "<svg viewBox=\"0 0 120 120\" class=\"pz-preview\" aria-hidden=\"true\"><rect x=\"10\" y=\"10\" width=\"100\" height=\"100\" rx=\"9\" fill=\"var(--surface)\" stroke=\"var(--ink)\" stroke-width=\"2\"/><rect x=\"10\" y=\"10\" width=\"100\" height=\"24\" fill=\"var(--key)\"/><rect x=\"10\" y=\"10\" width=\"26\" height=\"100\" fill=\"var(--key)\"/><g stroke=\"var(--line)\" stroke-width=\"1.4\"><line x1=\"36\" y1=\"10\" x2=\"36\" y2=\"110\"/><line x1=\"61\" y1=\"10\" x2=\"61\" y2=\"110\"/><line x1=\"86\" y1=\"10\" x2=\"86\" y2=\"110\"/><line x1=\"10\" y1=\"34\" x2=\"110\" y2=\"34\"/><line x1=\"10\" y1=\"59\" x2=\"110\" y2=\"59\"/><line x1=\"10\" y1=\"84\" x2=\"110\" y2=\"84\"/></g><g font-family=\"system-ui,sans-serif\" font-weight=\"800\" font-size=\"14\" text-anchor=\"middle\"><text x=\"48\" y=\"52\" fill=\"#10b981\">✓</text><text x=\"73\" y=\"52\" fill=\"var(--muted)\">×</text><text x=\"98\" y=\"52\" fill=\"var(--muted)\">×</text><text x=\"48\" y=\"77\" fill=\"var(--muted)\">×</text><text x=\"73\" y=\"77\" fill=\"var(--muted)\">×</text><text x=\"98\" y=\"77\" fill=\"#10b981\">✓</text><text x=\"48\" y=\"102\" fill=\"var(--muted)\">×</text><text x=\"73\" y=\"102\" fill=\"#10b981\">✓</text><text x=\"98\" y=\"102\" fill=\"var(--muted)\">×</text></g></svg>",
};
function mountSvgSprite() {
    if (typeof document === 'undefined' || !document.body)
        return;
    if (document.querySelector('svg[data-svg-sprite]'))
        return;
    const host = document.createElement('div');
    host.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" data-svg-sprite="1" style="display:none">' + SVG_ICON_SPRITE + '</svg>';
    const svg = host.firstElementChild;
    if (svg)
        document.body.prepend(svg);
}
function svgPreviewById(id) {
    const wrap = document.createElement('div');
    wrap.className = 'pz-preview-wrap';
    wrap.innerHTML = SVG_PREVIEWS[id] ?? '';
    return wrap;
}

// --- src/catalog.ts ---
"use strict";
const GAME_CATEGORIES = ['all', 'numbers', 'mines', 'cube', 'shading', 'loops', 'deduction'];
const LOBBY_PAGE_SIZE = 6;
function filterCatalog(entries, category) {
    return category === 'all' ? entries : entries.filter(e => e.category === category);
}
function paginateCatalog(items, page, pageSize = LOBBY_PAGE_SIZE) {
    const totalItems = items.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const safePage = Math.max(1, Math.min(totalPages, Math.floor(page)));
    const start = (safePage - 1) * pageSize;
    return {
        items: items.slice(start, start + pageSize),
        page: safePage,
        totalPages,
        totalItems,
    };
}
function hasSavedProgress(key, check) {
    const raw = read(key);
    if (!isObject(raw))
        return false;
    // A lazy game can tell the lobby whether its board is in progress without
    // loading its generator. Older saves still use the format-specific check.
    return typeof raw.resumable === 'boolean' ? raw.resumable : check(raw);
}
const cubeTitles = {
    cube: { 'zh-CN': '魔方', 'zh-TW': '魔術方塊', en: "Rubik's Cube", ja: 'ルービックキューブ' },
    mirror: { 'zh-CN': '镜面魔方', 'zh-TW': '鏡面魔術方塊', en: 'Mirror Cube', ja: 'ミラーキューブ' },
    pyraminx: { 'zh-CN': '金字塔', 'zh-TW': '金字塔', en: 'Pyraminx', ja: 'ピラミンクス' },
    megaminx: { 'zh-CN': '五魔方', 'zh-TW': '五魔術方塊', en: 'Megaminx', ja: 'メガミンクス' },
    sq0: { 'zh-CN': 'SQ-0', 'zh-TW': 'SQ-0', en: 'Square-0', ja: 'スクエア 0' },
    sq1: { 'zh-CN': 'SQ-1', 'zh-TW': 'SQ-1', en: 'Square-1', ja: 'スクエア 1' },
    sq2: { 'zh-CN': 'SQ-2', 'zh-TW': 'SQ-2', en: 'Square-2', ja: 'スクエア 2' },
    ssq: { 'zh-CN': '圆心 SQ-1', 'zh-TW': '圓心 SQ-1', en: 'Super SQ-1', ja: 'スーパー SQ-1' },
    gear: { 'zh-CN': '齿轮魔方', 'zh-TW': '齒輪魔術方塊', en: 'Gear Cube', ja: 'ギアキューブ' },
    gearcyl: { 'zh-CN': '齿轮圆柱', 'zh-TW': '齒輪圓柱', en: 'Gear Cylinder', ja: 'ギア円柱' },
    gearball: { 'zh-CN': '齿轮球', 'zh-TW': '齒輪球', en: 'Gear Ball', ja: 'ギアボール' },
    mastermorphix: { 'zh-CN': '粽子魔方', 'zh-TW': '粽子魔術方塊', en: 'Morphix', ja: 'モルフィックス' },
    skewb: { 'zh-CN': '斜转', 'zh-TW': '斜轉', en: 'Skewb', ja: 'スキューブ' },
};
function cubeOrder() {
    const saved = read('cube.order');
    const n = isObject(saved) && typeof saved.n === 'number' ? saved.n : 3;
    return { n, arrows: isObject(saved) && saved.arrows === true };
}
// Adapter IDs double as save keys. Sizes start at 2. The two- and four-layer
// Square-1 adapters retain their original IDs, distinct from the Square-2 series.
const cubeVariants = {
    sq0: { key: 'cube.sq0Layers', ids: ['sq0_2', 'sq0_3', 'sq0_4', 'sq0_5', 'sq0_6'] },
    sq1: { key: 'cube.sq1Layers', ids: ['sq2', 'sq1', 'sq4', 'sq1_5', 'sq1_6'] },
    sq2: { key: 'cube.sq2Layers', ids: ['sq2_2', 'sq2_3', 'sq2_4', 'sq2_5', 'sq2_6'] },
    ssq: { key: 'cube.ssqLayers', ids: ['ssq_2', 'ssq_3', 'ssq_4', 'ssq_5', 'ssq_6'] },
    pyraminx: { key: 'cube.pyraOrder', ids: ['pyra2', 'pyraminx', 'pyra4', 'pyra5'] },
    mastermorphix: { key: 'cube.morphOrder', ids: ['morph2', 'mastermorphix', 'morph4', 'morph5'] },
};
function hasCubeVariants(id) {
    return id in cubeVariants;
}
function cubePuzzleId(id) {
    if (!hasCubeVariants(id))
        return id;
    const { key, ids } = cubeVariants[id];
    const size = read(key);
    const selected = typeof size === 'number' ? ids[size - 2] : undefined;
    return selected ?? ids[id === 'ssq' ? 0 : 1];
}
function cubeSlot(id, order) {
    if (id !== 'cube')
        return id + '.v1';
    const { n, arrows } = order ?? cubeOrder();
    return 'cube.v2.' + n + (arrows ? '.arrows' : '.plain');
}
function cubeEntrySlot(id) {
    return cubeSlot(id === 'cube' ? id : cubePuzzleId(id));
}
const cubeEntries = Object.keys(cubeTitles).map(id => ({
    id, view: 'cube', category: 'cube', bundle: 'cube',
    scripts: ['dist/vendor/three.min.js', 'dist/games/cube.js'],
    styles: ['static/styles/cube.css'],
    titles: cubeTitles[id],
    resumable: () => hasSavedProgress(cubeEntrySlot(id), raw => raw.playing === true),
    preview: () => svgPreviewById(id),
}));
function createCatalog() {
    const sudokuResumable = (key) => () => hasSavedProgress(key, raw => raw.started === true && raw.won !== true);
    const puzzleResumable = (key, arrayKey) => () => hasSavedProgress(key, raw => {
        const g = raw.game;
        if (!isObject(g))
            return false;
        const arr = g[arrayKey];
        return Array.isArray(arr) && arr.some(v => typeof v === 'number' && v !== 0);
    });
    return [
        {
            id: 'sudoku',
            view: 'sudoku',
            category: 'numbers',
            bundle: 'sudoku',
            scripts: ['dist/games/sudoku.js'],
            styles: [],
            titles: { 'zh-CN': '经典数独', 'zh-TW': '經典數獨', en: 'Classic Sudoku', ja: '数独' },
            resumable: sudokuResumable('sudoku.v2'),
            preview: () => svgPreviewById('sudoku'),
        },
        {
            id: 'jigsaw',
            view: 'sudoku',
            category: 'numbers',
            bundle: 'sudoku',
            scripts: ['dist/games/sudoku.js'],
            styles: [],
            titles: { 'zh-CN': '异形数独', 'zh-TW': '異形數獨', en: 'Jigsaw Sudoku', ja: 'ジグソー数独' },
            resumable: sudokuResumable('jigsaw.v2'),
            preview: () => svgPreviewById('jigsaw'),
        },
        {
            id: 'calcudoku',
            view: 'puzzleView',
            category: 'numbers',
            bundle: 'calcudoku',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/calcudoku.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '算术数独', 'zh-TW': '算術數獨', en: 'Calcudoku', ja: '計算数独' },
            resumable: puzzleResumable('puzzle.calcudoku.v1', 'values'),
            preview: () => svgPreviewById('calcudoku'),
        },
        {
            id: 'mines',
            view: 'mines',
            category: 'mines',
            bundle: 'mines',
            scripts: ['dist/games/mines.js'],
            styles: ['static/styles/mines.css'],
            titles: { 'zh-CN': '经典扫雷', 'zh-TW': '經典踩地雷', en: 'Classic Minesweeper', ja: 'マインスイーパー' },
            resumable: () => hasSavedProgress('mines.v1', raw => {
                const g = raw.game;
                return isObject(g) && Array.isArray(g.open) && Array.isArray(g.flags) &&
                    (g.open.length > 0 || g.flags.length > 0);
            }),
            preview: () => svgPreviewById('mines'),
        },
        {
            id: 'hexcells',
            view: 'hexcells',
            category: 'mines',
            bundle: 'hexcells',
            scripts: ['dist/games/hexcells.js'],
            styles: ['static/styles/hexcells.css'],
            titles: { 'zh-CN': '蜂巢扫雷', 'zh-TW': '蜂巢掃雷', en: 'Hexcells', ja: 'ヘックスセルズ' },
            resumable: () => hasSavedProgress('hexcells.v1', raw => {
                const g = raw.game;
                return isObject(g) && Array.isArray(g.revealed) && g.revealed.length > 0 && g.won !== true;
            }),
            preview: () => svgPreviewById('hexcells'),
        },
        {
            id: 'nonogram',
            view: 'nonogram',
            category: 'shading',
            bundle: 'nonogram',
            scripts: ['dist/games/nonogram.js'],
            styles: ['static/styles/nonogram.css'],
            titles: { 'zh-CN': '黑白数织', 'zh-TW': '黑白數織', en: 'Nonogram', ja: 'ノノグラム' },
            resumable: puzzleResumable('nonogram.mono.v1', 'cells'),
            preview: () => svgPreviewById('nonogram'),
        },
        {
            id: 'nonogram-color',
            view: 'nonogram',
            category: 'shading',
            bundle: 'nonogram',
            scripts: ['dist/games/nonogram.js'],
            styles: ['static/styles/nonogram.css'],
            titles: { 'zh-CN': '彩色数织', 'zh-TW': '彩色數織', en: 'Color Nonogram', ja: 'カラーノノグラム' },
            resumable: puzzleResumable('nonogram.color.v1', 'cells'),
            preview: () => svgPreviewById('nonogram-color'),
        },
        {
            id: 'lightup',
            view: 'puzzleView',
            category: 'shading',
            bundle: 'lightup',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/lightup.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '点灯', 'zh-TW': '點燈', en: 'Light Up', ja: 'ライトアップ' },
            resumable: puzzleResumable('puzzle.lightup.v1', 'marks'),
            preview: () => svgPreviewById('lightup'),
        },
        {
            id: 'tents',
            view: 'puzzleView',
            category: 'shading',
            bundle: 'tents',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/tents.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '帐篷与树', 'zh-TW': '帳篷與樹', en: 'Tents', ja: 'テントと木' },
            resumable: puzzleResumable('puzzle.tents.v1', 'marks'),
            preview: () => svgPreviewById('tents'),
        },
        {
            id: 'loopy',
            view: 'puzzleView',
            category: 'loops',
            bundle: 'loopy',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/loopy.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '数回', 'zh-TW': '數回', en: 'Loopy', ja: 'ルーピー' },
            resumable: puzzleResumable('puzzle.loopy.v1', 'edges'),
            preview: () => svgPreviewById('loopy'),
        },
        {
            id: 'bridges',
            view: 'puzzleView',
            category: 'loops',
            bundle: 'bridges',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/bridges.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '数桥', 'zh-TW': '數橋', en: 'Bridges', ja: 'ブリッジ' },
            resumable: puzzleResumable('puzzle.bridges.v1', 'bridges'),
            preview: () => svgPreviewById('bridges'),
        },
        {
            id: 'towers',
            view: 'puzzleView',
            category: 'numbers',
            bundle: 'towers',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/towers.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '摩天大楼', 'zh-TW': '摩天大樓', en: 'Towers', ja: 'ビルディング' },
            resumable: puzzleResumable('puzzle.towers.v1', 'values'),
            preview: () => svgPreviewById('towers'),
        },
        {
            id: 'unequal',
            view: 'puzzleView',
            category: 'numbers',
            bundle: 'unequal',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/unequal.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '不等号', 'zh-TW': '不等號', en: 'Unequal', ja: '不等号パズル' },
            resumable: puzzleResumable('puzzle.unequal.v1', 'values'),
            preview: () => svgPreviewById('unequal'),
        },
        {
            id: 'unruly',
            view: 'puzzleView',
            category: 'numbers',
            bundle: 'unruly',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/unruly.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '01 填数', 'zh-TW': '01 填數', en: 'Unruly', ja: '01 パズル' },
            resumable: puzzleResumable('puzzle.unruly.v1', 'tiles'),
            preview: () => svgPreviewById('unruly'),
        },
        {
            id: 'mosaic',
            view: 'puzzleView',
            category: 'shading',
            bundle: 'mosaic',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/mosaic.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '马赛克', 'zh-TW': '馬賽克', en: 'Mosaic', ja: 'モザイク' },
            resumable: puzzleResumable('puzzle.mosaic.v1', 'marks'),
            preview: () => svgPreviewById('mosaic'),
        },
        {
            id: 'rectangles',
            view: 'puzzleView',
            category: 'shading',
            bundle: 'rectangles',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/rectangles.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '数方', 'zh-TW': '數方', en: 'Rectangles', ja: '四角に切れ' },
            resumable: () => hasSavedProgress('puzzle.rectangles.v1', raw => {
                const g = raw.game;
                return isObject(g) && Array.isArray(g.rects) && g.rects.length > 0;
            }),
            preview: () => svgPreviewById('rectangles'),
        },
        {
            id: 'pearl',
            view: 'puzzleView',
            category: 'loops',
            bundle: 'pearl',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/pearl.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '珍珠', 'zh-TW': '珍珠', en: 'Pearl', ja: 'パール' },
            resumable: puzzleResumable('puzzle.pearl.v1', 'edges'),
            preview: () => svgPreviewById('pearl'),
        },
        {
            id: 'islands',
            view: 'puzzleView',
            category: 'shading',
            bundle: 'islands',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/islands.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '数墙', 'zh-TW': '數牆', en: 'Islands', ja: 'ぬりかべ' },
            resumable: puzzleResumable('puzzle.islands.v1', 'marks'),
            preview: () => svgPreviewById('islands'),
        },
        {
            id: 'singles',
            view: 'puzzleView',
            category: 'shading',
            bundle: 'singles',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/singles.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '数壹', 'zh-TW': '數壹', en: 'Singles', ja: 'ひとりにしてくれ' },
            resumable: puzzleResumable('puzzle.singles.v1', 'marks'),
            preview: () => svgPreviewById('singles'),
        },
        {
            id: 'dominosa',
            view: 'puzzleView',
            category: 'shading',
            bundle: 'dominosa',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/dominosa.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '多米诺', 'zh-TW': '多米諾', en: 'Dominosa', ja: 'ドミノ分割' },
            resumable: () => hasSavedProgress('puzzle.dominosa.v1', raw => {
                const g = raw.game;
                return isObject(g) && Array.isArray(g.partner) && g.partner.some(v => typeof v === 'number' && v >= 0);
            }),
            preview: () => svgPreviewById('dominosa'),
        },
        {
            id: 'flip',
            view: 'puzzleView',
            category: 'shading',
            bundle: 'flip',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/flip.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '翻转熄灯', 'zh-TW': '翻轉熄燈', en: 'Flip', ja: 'フリップ' },
            resumable: () => hasSavedProgress('puzzle.flip.v1', raw => {
                const g = raw.game;
                return isObject(g) && Array.isArray(g.history) && g.history.length > 0;
            }),
            preview: () => svgPreviewById('flip'),
        },
        {
            id: 'stars',
            view: 'puzzleView',
            category: 'shading',
            bundle: 'stars',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/stars.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '星辰战', 'zh-TW': '星辰戰', en: 'Stars', ja: 'スターバトル' },
            resumable: puzzleResumable('puzzle.stars.v1', 'marks'),
            preview: () => svgPreviewById('stars'),
        },
        {
            id: 'galaxies',
            view: 'puzzleView',
            category: 'shading',
            bundle: 'galaxies',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/galaxies.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '对称星系', 'zh-TW': '對稱星系', en: 'Galaxies', ja: '天体ショー' },
            resumable: () => hasSavedProgress('puzzle.galaxies.v1', raw => {
                const g = raw.game;
                return isObject(g) && Array.isArray(g.edges) && g.edges.some(Boolean);
            }),
            preview: () => svgPreviewById('galaxies'),
        },
        {
            id: 'signpost',
            view: 'puzzleView',
            category: 'loops',
            bundle: 'signpost',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/signpost.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '路标连号', 'zh-TW': '路標連號', en: 'Signpost', ja: 'サインポスト' },
            resumable: () => hasSavedProgress('puzzle.signpost.v1', raw => {
                const g = raw.game;
                return isObject(g) && Array.isArray(g.next) && g.next.some(v => typeof v === 'number' && v >= 0);
            }),
            preview: () => svgPreviewById('signpost'),
        },
        {
            id: 'net',
            view: 'puzzleView',
            category: 'loops',
            bundle: 'net',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/net.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '旋转管网', 'zh-TW': '旋轉管網', en: 'Net', ja: 'ネットワーク' },
            resumable: () => hasSavedProgress('puzzle.net.v1', raw => {
                const g = raw.game;
                return isObject(g) && Array.isArray(g.history) && g.history.length > 0;
            }),
            preview: () => svgPreviewById('net'),
        },
        {
            id: 'tracks',
            view: 'puzzleView',
            category: 'loops',
            bundle: 'tracks',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/tracks.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '铁轨连线', 'zh-TW': '鐵軌連線', en: 'Tracks', ja: '線路パズル' },
            resumable: () => hasSavedProgress('puzzle.tracks.v1', raw => {
                const g = raw.game;
                return isObject(g) && Array.isArray(g.edges) && g.edges.some(v => v === 1 || v === 2);
            }),
            preview: () => svgPreviewById('tracks'),
        },
        {
            id: 'magnets',
            view: 'puzzleView',
            category: 'shading',
            bundle: 'magnets',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/magnets.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '正负磁铁', 'zh-TW': '正負磁鐵', en: 'Magnets', ja: 'マグネット' },
            resumable: () => hasSavedProgress('puzzle.magnets.v1', raw => {
                const g = raw.game;
                return isObject(g) && Array.isArray(g.states) && g.states.some(v => v !== 0);
            }),
            preview: () => svgPreviewById('magnets'),
        },
        {
            id: 'range',
            view: 'puzzleView',
            category: 'shading',
            bundle: 'range',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/range.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '十字视野', 'zh-TW': '十字視野', en: 'Range', ja: 'くろます' },
            resumable: () => hasSavedProgress('puzzle.range.v1', raw => Array.isArray(raw.marks) && raw.marks.some(v => v !== 0)),
            preview: () => svgPreviewById('range'),
        },
        {
            id: 'filling',
            view: 'puzzleView',
            category: 'numbers',
            bundle: 'filling',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/filling.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '连块填数', 'zh-TW': '連塊填數', en: 'Filling', ja: 'フィルオミノ' },
            resumable: () => hasSavedProgress('puzzle.filling.v1', raw => Array.isArray(raw.values) && raw.values.some(v => typeof v === 'number' && v > 0)),
            preview: () => svgPreviewById('filling'),
        },
        {
            id: 'undead',
            view: 'puzzleView',
            category: 'mines',
            bundle: 'undead',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/undead.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '镜中幽灵', 'zh-TW': '鏡中幽靈', en: 'Undead', ja: 'アンデッド' },
            resumable: () => hasSavedProgress('puzzle.undead.v1', raw => Array.isArray(raw.values) && raw.values.some(v => typeof v === 'number' && v > 0)),
            preview: () => svgPreviewById('undead'),
        },
        {
            id: 'palisade',
            view: 'puzzleView',
            category: 'loops',
            bundle: 'palisade',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/palisade.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '等分栅栏', 'zh-TW': '等分柵欄', en: 'Palisade', ja: 'パリセード' },
            resumable: () => hasSavedProgress('puzzle.palisade.v1', raw => Array.isArray(raw.marks) && raw.marks.some(v => v !== 0)),
            preview: () => svgPreviewById('palisade'),
        },
        {
            id: 'untangle',
            view: 'puzzleView',
            category: 'loops',
            bundle: 'untangle',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/untangle.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '解开缠结', 'zh-TW': '解開纏結', en: 'Untangle', ja: 'アントングル' },
            resumable: () => hasSavedProgress('puzzle.untangle.v1', raw => Array.isArray(raw.points) && raw.points.length > 0),
            preview: () => svgPreviewById('untangle'),
        },
        {
            id: 'crosssums',
            view: 'puzzleView',
            category: 'numbers',
            bundle: 'crosssums',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/crosssums.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '数和', 'zh-TW': '數和', en: 'Cross Sums', ja: 'カックロ' },
            resumable: () => hasSavedProgress('puzzle.crosssums.v1', raw => Array.isArray(raw.values) && raw.values.some(v => typeof v === 'number' && v > 0)),
            preview: () => svgPreviewById('crosssums'),
        },
        {
            id: 'map',
            view: 'puzzleView',
            category: 'shading',
            bundle: 'map',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/map.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '四色地图', 'zh-TW': '四色地圖', en: 'Map', ja: '四色マップ' },
            resumable: () => hasSavedProgress('puzzle.map.v1', raw => Array.isArray(raw.colors) && raw.colors.some(v => typeof v === 'number' && v > 0)),
            preview: () => svgPreviewById('map'),
        },
        {
            id: 'flood',
            view: 'puzzleView',
            category: 'shading',
            bundle: 'flood',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/flood.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '色彩泛滥', 'zh-TW': '色彩泛濫', en: 'Flood', ja: 'フラッド' },
            resumable: () => hasSavedProgress('puzzle.flood.v1', raw => Array.isArray(raw.history) && raw.history.length > 0),
            preview: () => svgPreviewById('flood'),
        },
        {
            id: 'fifteen',
            view: 'puzzleView',
            category: 'numbers',
            bundle: 'fifteen',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/fifteen.js'],
            styles: ['static/styles/puzzles.css'],
            titles: { 'zh-CN': '十五数码', 'zh-TW': '十五數碼', en: 'Fifteen', ja: '15 パズル' },
            resumable: () => hasSavedProgress('puzzle.fifteen.v1', raw => Array.isArray(raw.board) && raw.board.length > 0),
            preview: () => svgPreviewById('fifteen'),
        },
        {
            id: 'clues',
            view: 'cluesView',
            category: 'deduction',
            bundle: 'clues',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/clues.js'],
            styles: ['static/styles/puzzles.css', 'static/styles/clues.css'],
            titles: { 'zh-CN': '证词推理', 'zh-TW': '證詞推理', en: 'Clues', ja: '証言ロジック' },
            resumable: () => hasSavedProgress('puzzle.clues.v1', raw => Array.isArray(raw.revealed) && raw.revealed.filter(Boolean).length > 1),
            preview: () => svgPreviewById('clues'),
        },
        {
            id: 'knights',
            view: 'knightsView',
            category: 'deduction',
            bundle: 'knights',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/knights.js'],
            styles: ['static/styles/puzzles.css', 'static/styles/clues.css', 'static/styles/knights.css'],
            titles: { 'zh-CN': '骑士与无赖', 'zh-TW': '騎士與無賴', en: 'Knights & Knaves', ja: '騎士と悪党' },
            resumable: () => hasSavedProgress('puzzle.knights.v1', raw => Array.isArray(raw.guesses) && raw.guesses.some(v => v !== 0)),
            preview: () => svgPreviewById('knights'),
        },
        {
            id: 'zebra',
            view: 'zebraView',
            category: 'deduction',
            bundle: 'zebra',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/zebra.js'],
            styles: ['static/styles/puzzles.css', 'static/styles/clues.css', 'static/styles/zebra.css'],
            titles: { 'zh-CN': '斑马逻辑表', 'zh-TW': '斑馬邏輯表', en: 'Logic Grid', ja: 'ゼブラパズル' },
            resumable: () => hasSavedProgress('puzzle.zebra.v1', raw => Array.isArray(raw.grid) && raw.grid.some(r => Array.isArray(r) && r.some(v => v !== 0))),
            preview: () => svgPreviewById('zebra'),
        },
        {
            id: 'cryptarithm',
            view: 'cryptarithmView',
            category: 'deduction',
            bundle: 'cryptarithm',
            scripts: ['dist/games/puzzles-kit.js', 'dist/games/cryptarithm.js'],
            styles: ['static/styles/puzzles.css', 'static/styles/clues.css', 'static/styles/cryptarithm.css'],
            titles: { 'zh-CN': '字母算式', 'zh-TW': '字母算式', en: 'Cryptarithm', ja: '覆面算' },
            resumable: () => hasSavedProgress('puzzle.cryptarithm.v1', raw => isObject(raw.mapping) && Object.keys(raw.mapping).length > 0),
            preview: () => svgPreviewById('cryptarithm'),
        },
        ...cubeEntries,
    ];
}

// --- src/shell.ts ---
"use strict";
function get(selector) {
    const element = document.querySelector(selector);
    if (!element)
        throw new Error('Missing element ' + selector);
    return element;
}
const button = (id) => get('#' + id);
function setDifficultyLabel(element, level, full) {
    const compact = document.createElement('span');
    compact.className = 'compact-level';
    compact.textContent = level;
    const detail = document.createElement('span');
    detail.className = 'full-level';
    detail.textContent = full;
    element.replaceChildren(compact, detail);
}
function read(key) {
    try {
        return JSON.parse(localStorage.getItem('mountain.' + key) ?? 'null');
    }
    catch {
        return null;
    }
}
function save(key, value) {
    try {
        localStorage.setItem('mountain.' + key, JSON.stringify(value));
    }
    catch {
        get('#notice').hidden = false;
        get('#notice').textContent = t.storage;
    }
}
const LAUNCH_PARAM_KEYS = [
    'game', 'g', 'category', 'cat', 'difficulty', 'level', 'd',
    'seed', 's', 'mode', 'size', 'state', 'mid', 'progress', 'fresh', 'new', 'notes',
    'zoom', 'tap', 'action', 'anim', 'start',
];
function parseBoolParam(raw) {
    if (raw === null)
        return false;
    const text = raw.trim().toLowerCase();
    return text === '' || text === '1' || text === 'true' || text === 'yes';
}
function parseDifficultyParam(raw) {
    if (!raw)
        return undefined;
    const text = raw.trim().toLowerCase();
    if (text === 'easy' || text === '0')
        return 'easy';
    if (text === 'medium' || text === '1')
        return 'medium';
    if (text === 'hard' || text === '2')
        return 'hard';
    return undefined;
}
function parseLaunchQuery(search, hash) {
    const searchParams = new URLSearchParams(search);
    const rawHash = hash.replace(/^#/, '');
    const catHashMatch = /^(?:cat|category)[=/]([a-z]+)$/i.exec(rawHash.trim());
    const qIndex = rawHash.indexOf('?');
    const hashId = catHashMatch ? '' : (qIndex >= 0 ? rawHash.slice(0, qIndex) : rawHash).trim().toLowerCase();
    const hashParams = qIndex >= 0 ? new URLSearchParams(rawHash.slice(qIndex + 1)) : new URLSearchParams();
    const param = (key) => hashParams.has(key) ? hashParams.get(key) : searchParams.get(key);
    const rawGame = (param('game') ?? param('g') ?? hashId).trim().toLowerCase();
    const rawCat = (param('category') ?? param('cat') ?? catHashMatch?.[1] ?? '').trim().toLowerCase();
    const category = GAME_CATEGORIES.find(c => c === rawCat);
    const difficulty = parseDifficultyParam(param('difficulty') ?? param('level') ?? param('d'));
    const rawSeed = (param('seed') ?? param('s') ?? '').trim();
    const rawMode = (param('mode') ?? '').trim().toLowerCase();
    const rawSize = param('size');
    const parsedSize = rawSize !== null ? Number(rawSize) : NaN;
    const size = Number.isInteger(parsedSize) && parsedSize > 0 ? parsedSize : undefined;
    const rawState = (param('state') ?? param('mid') ?? param('progress') ?? '').trim();
    const fresh = parseBoolParam(param('fresh') ?? param('new'));
    const notes = parseBoolParam(param('notes'));
    const rawZoom = param('zoom');
    const parsedZoom = rawZoom !== null ? Number(rawZoom) : NaN;
    const zoom = Number.isFinite(parsedZoom) && parsedZoom > 0 ? parsedZoom : undefined;
    const rawTap = (param('tap') ?? param('action') ?? '').trim().toLowerCase();
    const tap = rawTap === 'flag' || rawTap === 'mark' ? 'flag'
        : rawTap === 'dig' || rawTap === 'reveal' ? 'dig' : undefined;
    const rawAnim = param('anim');
    const anim = rawAnim === null ? undefined : parseBoolParam(rawAnim);
    const rawStart = (param('start') ?? '').trim();
    return {
        ...(rawGame ? { game: rawGame } : {}),
        ...(category ? { category } : {}),
        ...(difficulty ? { difficulty } : {}),
        ...(rawSeed ? { seed: rawSeed } : {}),
        ...(rawMode ? { mode: rawMode } : {}),
        ...(size !== undefined ? { size } : {}),
        ...(rawState ? { state: rawState } : {}),
        ...(fresh ? { fresh: true } : {}),
        ...(notes ? { notes: true } : {}),
        ...(zoom !== undefined ? { zoom } : {}),
        ...(tap ? { tap } : {}),
        ...(anim !== undefined ? { anim } : {}),
        ...(rawStart ? { start: rawStart } : {}),
    };
}
function hasLaunchSetup(options) {
    return options.difficulty !== undefined || options.seed !== undefined || options.mode !== undefined ||
        options.size !== undefined || options.state !== undefined || !!options.fresh || !!options.notes ||
        options.zoom !== undefined || options.tap !== undefined || options.anim !== undefined ||
        options.start !== undefined;
}
const prefs = read('settings');
let language = isObject(prefs) ? locales.find(x => x === prefs.language) ?? 'auto' : 'auto';
const themePrefs = parseThemePrefs(prefs);
let sound = isObject(prefs) && prefs.sound === true;
let vibration = isObject(prefs) && prefs.vibration === true;
function saveSettings() {
    save('settings', {
        mode: themePrefs.mode,
        light: themePrefs.light,
        dark: themePrefs.dark,
        custom: themePrefs.custom,
        language,
        sound,
        vibration,
    });
}
let t = messages.en;
let audio;
function buzz(pattern) {
    if (!vibration || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function')
        return;
    try {
        navigator.vibrate(pattern);
    }
    catch { }
}
function vibrationPattern(frequency) {
    if (frequency >= 800)
        return [24, 40, 24, 40, 56];
    if (frequency < 220)
        return [45, 45, 65];
    return frequency < 400 ? 12 : 16;
}
function tone(frequency, delay = 0) {
    buzz(vibrationPattern(frequency));
    if (!sound || !window.AudioContext)
        return;
    audio ??= new AudioContext();
    const start = audio.currentTime + delay;
    const osc = audio.createOscillator(), volume = audio.createGain();
    osc.frequency.value = frequency;
    volume.gain.setValueAtTime(.045, start);
    volume.gain.exponentialRampToValueAtTime(.0001, start + .24);
    osc.connect(volume).connect(audio.destination);
    osc.start(start);
    osc.stop(start + .25);
}
function label(id, value) {
    const el = get('#' + id);
    el.title = value;
    el.setAttribute('aria-label', value);
}
function renderSound() {
    get('#audio use').setAttribute('href', sound ? '#volume' : '#mute');
    button('audio').classList.toggle('muted', !sound);
    label('audio', (sound ? t.soundOff : t.soundOn) + ' (M)');
}
function toggleSound() {
    sound = !sound;
    if (!sound) {
        // Closing the context silences both active and scheduled notes.
        void audio?.close();
        audio = undefined;
    }
    else
        tone(660);
    saveSettings();
    renderSound();
}
function toggleVibration() {
    vibration = !vibration;
    if (vibration)
        buzz(18);
    else if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
            navigator.vibrate(0);
        }
        catch { }
    }
    saveSettings();
}
button('audio').onclick = toggleSound;
document.addEventListener('keydown', event => {
    if (event.key.toLowerCase() !== 'm' || event.repeat || event.isComposing ||
        event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented)
        return;
    if (event.target instanceof HTMLElement &&
        (event.target.isContentEditable || event.target.matches('input, textarea, select')))
        return;
    event.preventDefault();
    toggleSound();
});
const dialog = get('dialog');
const content = get('#content');
function closeModal() {
    dialog.close();
    document.body.classList.remove('cover');
}
function modal(title, cover = false) {
    document.body.classList.toggle('cover', cover);
    get('#heading').textContent = title;
    content.replaceChildren();
    if (!dialog.open)
        dialog.showModal();
}
function paragraph(text) {
    const p = document.createElement('p');
    p.textContent = text;
    content.append(p);
}
function touchActions(tap, hold) {
    return t.touchActions.replace('{tap}', tap).replace('{hold}', hold);
}
const portrait = matchMedia('(orientation: portrait)');
const roundBar = get('#roundBar');
const roundTime = get('#roundTimer time');
function displayTime(el, text) {
    if (el.textContent !== text)
        el.textContent = text;
    if (roundTime.textContent !== text && !el.closest('[hidden]'))
        roundTime.textContent = text;
}
function updateRoundTimer(paused) {
    label('roundTimer', paused ? t.resume : t.pause);
    button('roundTimer').setAttribute('aria-pressed', String(paused));
    get('#roundTimer use').setAttribute('href', paused ? '#resumeIcon' : '#pauseIcon');
}
function pauseRound(root, paused) {
    root.inert = paused;
    root.classList.toggle('round-paused', paused);
    updateRoundTimer(paused);
}
portrait.addEventListener('change', () => {
    if (!portrait.matches && document.querySelector('main.round-paused'))
        button('roundTimer').click();
});
function roundControls(root, options) {
    if (root.hidden)
        return;
    roundBar.hidden = false;
    const details = button('roundDetails');
    if (options.level)
        details.textContent = options.level;
    else
        details.innerHTML = '<svg><use href="#infoIcon"/></svg>';
    label('roundDetails', options.level ? t.boardInfo + ' · ' + options.level : t.boardInfo);
    details.onclick = options.details;
    roundTime.textContent = options.time;
    button('roundTimer').disabled = options.finished;
    const toggle = () => {
        if (options.toggle)
            return options.toggle();
        pauseRound(root, !root.inert);
        options.sync?.();
    };
    button('roundTimer').onclick = toggle;
    label('roundRestart', t.restart);
    button('roundRestart').onclick = () => {
        if (root.inert)
            toggle();
        options.restart();
    };
    const newGame = button('roundNew');
    newGame.hidden = !options.newGame;
    if (options.newGame) {
        label('roundNew', t.newGame);
        get('#roundNew span').textContent = t.newGame;
        newGame.onclick = options.newGame;
    }
    else {
        newGame.onclick = null;
    }
    updateRoundTimer(options.paused ?? root.inert);
}
function deductionControls(root, stats, level, seed, time, finished, sync, restart, setup, newGame) {
    roundControls(root, {
        level, time, finished, sync, restart, newGame,
        details: () => roundDetails(level, seed, setup, () => {
            for (const item of stats.querySelectorAll('.cl-stat-item')) {
                paragraph(item.lastElementChild.textContent + ' · ' + item.firstElementChild.textContent);
            }
        }),
    });
}
function roundDetails(level, seed, setup, extra) {
    modal(document.title + ' · ' + t.boardInfo);
    paragraph(t.difficulty + ' · ' + level + '　' + t.time + ' · ' + roundTime.textContent);
    if (seed) {
        const code = document.createElement('code');
        code.textContent = seed;
        const row = document.createElement('div');
        row.className = 'current-seed';
        row.append(t.currentSeed, code);
        content.append(row);
    }
    extra?.();
    action(t.newGame, setup);
}
function showBoardDetails(rows, seed, tap, hold, restart) {
    modal(document.title + ' · ' + t.boardInfo);
    const list = document.createElement('dl');
    list.className = 'board-details';
    rows.push([t.currentSeed, seed]);
    for (const [name, value] of rows) {
        const term = document.createElement('dt');
        const detail = document.createElement('dd');
        term.textContent = name;
        detail.textContent = String(value);
        list.append(term, detail);
    }
    content.append(list);
    paragraph(touchActions(tap, hold));
    if (!restart.offsetWidth && !restart.disabled) {
        action(restart.title, () => restart.click()).className = 'detail-restart';
    }
}
// A hold consumes the tap. Dragging or adding a second finger cancels it.
function onBoardHold(viewport, hold) {
    let timeout = 0, x = 0, y = 0;
    let handled = false;
    const cancel = () => window.clearTimeout(timeout);
    viewport.addEventListener('touchstart', event => {
        cancel();
        if (event.touches.length !== 1)
            return;
        handled = false;
        if (viewport.closest('.paused'))
            return;
        const touch = event.touches[0];
        x = touch.clientX;
        y = touch.clientY;
        timeout = window.setTimeout(() => {
            if (dialog.open || document.hidden || !viewport.clientWidth)
                return;
            handled = true;
            hold(x, y);
        }, 420);
    }, { passive: true });
    viewport.addEventListener('touchmove', event => {
        const touch = event.touches[0];
        if (Math.hypot(touch.clientX - x, touch.clientY - y) > 12)
            cancel();
    }, { passive: true });
    viewport.addEventListener('touchend', event => {
        cancel();
        if (handled && event.cancelable)
            event.preventDefault();
    }, { passive: false });
    viewport.addEventListener('touchcancel', cancel);
}
function action(text, handler, active) {
    const el = document.createElement('button');
    el.textContent = text;
    el.className = active === undefined ? 'primary' : 'choice';
    if (active !== undefined)
        el.setAttribute('aria-pressed', String(active));
    if (active)
        el.insertAdjacentHTML('beforeend', '<svg><use href="#check"/></svg>');
    el.onclick = handler;
    content.append(el);
    return el;
}
button('close').onclick = closeModal;
dialog.oncancel = e => { e.preventDefault(); closeModal(); };
dialog.onclick = e => {
    const box = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < box.left || e.clientX > box.right ||
        e.clientY < box.top || e.clientY > box.bottom))
        closeModal();
};
const bundleFactories = new Map();
function registerBundle(name, factory) {
    bundleFactories.set(name, factory);
}
function appVersion() {
    return document.querySelector('meta[name="app-version"]')?.content.trim() ?? '';
}
function withAppVersion(url) {
    const version = appVersion();
    if (!version || /^(?:[a-z]+:|\/\/|#|data:)/i.test(url))
        return url;
    const sep = url.includes('?') ? '&' : '?';
    return url + sep + 'v=' + encodeURIComponent(version);
}
const loadedAssets = new Map();
function discardAsset(url) {
    loadedAssets.get(url)?.element.remove();
    loadedAssets.delete(url);
}
function loadAsset(url, kind) {
    const existing = loadedAssets.get(url);
    if (existing)
        return existing.promise;
    const versioned = withAppVersion(url);
    let element;
    if (kind === 'stylesheet') {
        if (document.querySelector(`link[rel="stylesheet"][href="${url}"], link[rel="stylesheet"][href="${versioned}"]`)) {
            return Promise.resolve();
        }
        element = document.createElement('link');
        element.rel = 'stylesheet';
        element.href = versioned;
    }
    else {
        element = document.createElement('script');
        element.src = versioned;
        element.async = false;
    }
    const promise = new Promise((resolve, reject) => {
        element.onload = () => resolve();
        element.onerror = () => reject(new Error('Failed to load ' + kind + ' ' + url));
        document.head.append(element);
    }).catch(error => {
        discardAsset(url);
        throw error;
    });
    loadedAssets.set(url, { element, promise });
    return promise;
}
const loadScript = (src) => loadAsset(src, 'script');
const loadStyle = (href) => loadAsset(href, 'stylesheet');
function activeLocale() {
    return language === 'auto' ? detectLanguage(navigator.languages) : language;
}
function launch(entries) {
    mountSvgSprite();
    let current;
    let currentEntry;
    let routeToken = 0;
    let activeCategory = 'all';
    let routedUrl = '';
    const loadedGames = new Map();
    const bundlePromises = new Map();
    const lobby = get('#lobby');
    document.addEventListener('pointerdown', event => {
        const open = lobby.querySelector('.feature.is-open');
        if (open && !open.contains(event.target))
            open.classList.remove('is-open');
    });
    const allViews = new Set(entries.map(e => e.view));
    function categoryLabel(cat) {
        switch (cat) {
            case 'all': return t.catAll;
            case 'numbers': return t.catNumbers;
            case 'mines': return t.catMines;
            case 'cube': return t.catCube;
            case 'shading': return t.catShading;
            case 'loops': return t.catLoops;
            case 'deduction': return t.catDeduction;
        }
    }
    async function loadBundle(entry) {
        await Promise.all(entry.styles.map(loadStyle));
        if (!bundleFactories.has(entry.bundle)) {
            for (const src of entry.scripts)
                await loadScript(src);
        }
        const factory = bundleFactories.get(entry.bundle);
        if (!factory) {
            // A script can fire load without registering its bundle. Keep shared dependencies.
            const script = entry.scripts.at(-1);
            if (script)
                discardAsset(script);
            throw new Error('Missing bundle factory ' + entry.bundle);
        }
        for (const game of factory())
            loadedGames.set(game.id, game);
    }
    async function ensureEntryLoaded(entry) {
        let pending = bundlePromises.get(entry.bundle);
        if (!pending) {
            pending = loadBundle(entry).finally(() => bundlePromises.delete(entry.bundle));
            bundlePromises.set(entry.bundle, pending);
        }
        await pending;
        const game = loadedGames.get(entry.id);
        if (!game)
            throw new Error('Game not registered in bundle: ' + entry.id);
        return game;
    }
    function listGames() {
        const locale = activeLocale();
        lobby.replaceChildren();
        const tabs = document.createElement('div');
        tabs.className = 'lobby-tabs';
        tabs.setAttribute('role', 'tablist');
        for (const cat of GAME_CATEGORIES) {
            const count = filterCatalog(entries, cat).length;
            if (cat !== 'all' && count === 0)
                continue;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'lobby-tab';
            btn.setAttribute('role', 'tab');
            btn.setAttribute('aria-selected', String(activeCategory === cat));
            const labelSpan = document.createElement('span');
            labelSpan.textContent = categoryLabel(cat);
            const badge = document.createElement('small');
            badge.textContent = String(count);
            btn.append(labelSpan, badge);
            btn.onclick = () => {
                if (activeCategory !== cat)
                    visitLobby(cat, 'replaceState');
            };
            tabs.append(btn);
        }
        lobby.append(tabs);
        const filtered = filterCatalog(entries, activeCategory);
        const grid = document.createElement('div');
        grid.className = 'lobby-grid';
        for (const entry of filtered) {
            const loaded = loadedGames.get(entry.id);
            const titleText = loaded ? loaded.title() : entry.titles[locale];
            const isResumable = loaded ? loaded.resumable() : entry.resumable();
            const card = document.createElement('article');
            card.className = 'feature panel';
            card.dataset.game = entry.id;
            const copy = document.createElement('div');
            copy.className = 'copy';
            const h2 = document.createElement('h2');
            h2.textContent = titleText;
            const controls = document.createElement('div');
            controls.className = 'lobby-actions';
            const play = document.createElement('a');
            play.href = '#' + entry.id;
            play.className = 'play';
            play.textContent = isResumable ? t.resume : t.newGame;
            play.setAttribute('aria-label', titleText + ' · ' + play.textContent);
            play.insertAdjacentHTML('beforeend', '<svg><use href="#arrowRight"/></svg>');
            controls.append(play);
            if (isResumable) {
                const start = document.createElement('button');
                start.type = 'button';
                start.className = 'play';
                start.textContent = t.newGame;
                start.setAttribute('aria-label', titleText + ' · ' + t.newGame);
                start.onclick = () => {
                    modal(titleText + ' · ' + t.newGame);
                    paragraph(t.abandonGame);
                    action(t.newGame, () => {
                        history.pushState(null, '', play.hash);
                        route(true);
                    });
                    action(t.cancel, closeModal).className = 'cancel-reset';
                };
                controls.append(start);
            }
            card.onclick = event => {
                if (controls.contains(event.target))
                    return;
                const pointer = event.pointerType;
                const mouse = pointer ? pointer === 'mouse' : matchMedia('(hover: hover)').matches;
                if (!mouse)
                    card.classList.add('is-open');
            };
            copy.append(h2, controls);
            const art = document.createElement('div');
            art.className = 'art';
            art.setAttribute('aria-hidden', 'true');
            art.append(loaded ? loaded.preview() : entry.preview());
            card.append(copy, art);
            grid.append(card);
        }
        lobby.append(grid);
    }
    const colorScheme = window.matchMedia?.('(prefers-color-scheme: dark)');
    const systemDark = () => !!colorScheme?.matches;
    const activeMode = () => resolveThemeMode(themePrefs.mode, systemDark(), themePrefs.custom);
    function syncTheme() { applyTheme(themePrefs, systemDark()); }
    function colorName(color) {
        return isPaletteId(color) ? t[color] : color.toUpperCase();
    }
    function themeSummary() {
        if (themePrefs.mode === 'custom')
            return t.modeCustom;
        const modeLabel = themePrefs.mode === 'auto' ? t.modeAuto : themePrefs.mode === 'light' ? t.modeLight : t.modeDark;
        return modeLabel + ' · ' + colorName(themePrefs[activeMode()]);
    }
    function render() {
        const locale = activeLocale();
        t = messages[locale];
        document.documentElement.lang = locale;
        syncTheme();
        const title = current ? current.title() : currentEntry ? currentEntry.titles[locale] : t.brand;
        document.title = title;
        get('#brand').textContent = current ? current.title() : currentEntry ? currentEntry.titles[locale] : '';
        get('#language span').textContent = languages[locale];
        renderSound();
        label('language', t.language);
        label('theme', t.theme);
        label('close', t.close);
        label('back', t.home);
        label('help', t.help);
        label('settings', t.settings);
        renderUpdateBanner();
        const inGame = !!(current || currentEntry);
        button('help').hidden = !current;
        get('#back').hidden = !inGame;
        button('language').hidden = inGame;
        lobby.hidden = inGame;
        if (current)
            current.render();
        else if (!currentEntry)
            listGames();
    }
    function hideAllViews() {
        for (const id of allViews)
            get('#' + id).hidden = true;
    }
    function visitLobby(category, method) {
        const url = new URL(location.href);
        for (const key of LAUNCH_PARAM_KEYS) {
            if (url.searchParams.has(key))
                url.searchParams.delete(key);
        }
        url.hash = category === 'all' ? '' : '?cat=' + category;
        try {
            history[method](null, '', url.href);
        }
        catch {
            // Some browsers restrict rewriting the query string of a local file.
            if (method === 'replaceState')
                location.replace(url.href);
            else
                location.assign(url.href);
            return;
        }
        void route();
    }
    async function route(startNew = false) {
        // Traversing one history entry can fire both popstate and hashchange.
        if (!startNew && routedUrl === location.href)
            return;
        routedUrl = location.href;
        const token = ++routeToken;
        const isCurrent = () => token === routeToken && routedUrl === location.href;
        closeModal();
        current?.leave();
        roundBar.hidden = true;
        document.querySelectorAll('main.round-paused').forEach(root => pauseRound(root, false));
        current = undefined;
        const launchOptions = parseLaunchQuery(location.search, location.hash);
        const entry = entries.find(e => e.id === launchOptions.game);
        currentEntry = entry;
        const notice = get('#notice');
        if (launchOptions.category)
            activeCategory = launchOptions.category;
        if (!entry) {
            if (!launchOptions.category && !location.hash)
                activeCategory = 'all';
            // A game query overrides the hash links on lobby cards.
            const query = new URLSearchParams(location.search);
            if (query.has('game') || query.has('g')) {
                visitLobby(activeCategory, 'replaceState');
                return;
            }
            notice.hidden = true;
            hideAllViews();
            render();
            window.scrollTo(0, 0);
            return;
        }
        try {
            let game = loadedGames.get(entry.id);
            if (!game) {
                hideAllViews();
                render();
                notice.textContent = t.loadingGame;
                notice.hidden = false;
                game = await ensureEntryLoaded(entry);
                if (!isCurrent())
                    return;
            }
            notice.hidden = true;
            if (!startNew && hasLaunchSetup(launchOptions))
                game.launch?.(launchOptions);
            current = game;
            const view = game.view ?? game.id;
            for (const id of allViews)
                get('#' + id).hidden = id !== view;
            render();
            window.scrollTo(0, 0);
            if (startNew)
                game.newGame?.();
        }
        catch (error) {
            if (!isCurrent())
                return;
            console.error('Failed to open game ' + entry.id, error);
            // Drop the failed URL so clicking the same card can start a new navigation.
            visitLobby(activeCategory, 'replaceState');
            notice.textContent = t.loadFailed;
            notice.hidden = false;
        }
    }
    function preferences() {
        saveSettings();
        closeModal();
        render();
    }
    function openLanguage() {
        modal(t.language);
        for (const lang of ['auto', ...locales]) {
            action(lang === 'auto' ? t.auto : languages[lang], () => { language = lang; preferences(); }, language === lang);
        }
    }
    function openTheme() {
        modal(t.theme);
        let editing = themePrefs.mode === 'light' ? 'light'
            : themePrefs.mode === 'dark' ? 'dark'
                : activeMode();
        const panel = document.createElement('div');
        panel.className = 'theme-panel';
        content.append(panel);
        function createPreview(labelText, badgeText) {
            const preview = document.createElement('div');
            preview.className = 'theme-preview';
            const card = document.createElement('div');
            card.className = 'theme-preview-card';
            const cells = document.createElement('div');
            cells.className = 'theme-preview-cells';
            const c1 = document.createElement('span');
            c1.textContent = '5';
            const c2 = document.createElement('span');
            c2.textContent = '9';
            const c3 = document.createElement('span');
            c3.textContent = '3';
            cells.append(c1, c2, c3);
            const pvLabel = document.createElement('span');
            pvLabel.textContent = labelText;
            card.append(cells, pvLabel);
            const pvBtn = document.createElement('span');
            pvBtn.className = 'theme-preview-btn';
            pvBtn.textContent = badgeText;
            preview.append(card, pvBtn);
            function applyPreview(tk, nextBadge) {
                preview.style.setProperty('--pv-bg', tk['--bg']);
                preview.style.setProperty('--pv-surface', tk['--surface']);
                preview.style.setProperty('--pv-border', tk['--border']);
                preview.style.setProperty('--pv-ink', tk['--ink']);
                preview.style.setProperty('--pv-deep', tk['--deep']);
                c1.style.background = tk['--wash'];
                c1.style.color = tk['--ink'];
                c2.style.background = tk['--selected'];
                c2.style.color = tk['--entry'];
                c2.style.boxShadow = 'inset 0 0 0 1.5px ' + tk['--accent'];
                c3.style.background = tk['--match'];
                c3.style.color = tk['--ink'];
                if (nextBadge !== undefined)
                    pvBtn.textContent = nextBadge;
            }
            return { preview, applyPreview };
        }
        function renderThemeDialog() {
            panel.replaceChildren();
            // 1. Appearance mode selector
            const modeSection = document.createElement('div');
            modeSection.className = 'theme-section';
            const modeTitle = document.createElement('div');
            modeTitle.className = 'theme-label';
            modeTitle.textContent = t.appearance;
            const modes = document.createElement('div');
            modes.className = 'theme-modes';
            const modeItems = [
                ['auto', t.modeAuto],
                ['light', t.modeLight],
                ['dark', t.modeDark],
                ['custom', t.modeCustom],
            ];
            for (const [m, text] of modeItems) {
                const el = document.createElement('button');
                el.textContent = text;
                el.setAttribute('aria-pressed', String(themePrefs.mode === m));
                el.onclick = () => {
                    themePrefs.mode = m;
                    if (m === 'light' || m === 'dark')
                        editing = m;
                    else if (m === 'auto')
                        editing = systemDark() ? 'dark' : 'light';
                    saveSettings();
                    syncTheme();
                    renderThemeDialog();
                };
                modes.append(el);
            }
            modeSection.append(modeTitle, modes);
            // 2a. Custom multi-color editor
            if (themePrefs.mode === 'custom') {
                const customSection = document.createElement('div');
                customSection.className = 'theme-section';
                const header = document.createElement('div');
                header.className = 'theme-label-row';
                const heading = document.createElement('span');
                heading.className = 'theme-label';
                heading.textContent = t.modeCustom;
                const resetBtn = document.createElement('button');
                resetBtn.className = 'theme-reset';
                resetBtn.textContent = t.resetColors;
                resetBtn.onclick = () => {
                    themePrefs.custom = { ...defaultCustomColors };
                    saveSettings();
                    syncTheme();
                    renderThemeDialog();
                };
                header.append(heading, resetBtn);
                const { preview, applyPreview } = createPreview(t.modeCustom, t.theme);
                const grid = document.createElement('div');
                grid.className = 'custom-color-grid';
                const customFields = [
                    ['bg', t.customBg],
                    ['surface', t.customSurface],
                    ['ink', t.customInk],
                    ['accent', t.customAccent],
                    ['selected', t.customSelected],
                    ['grid', t.customGrid],
                ];
                for (const [key, labelText] of customFields) {
                    const item = document.createElement('label');
                    item.className = 'custom-color-item';
                    const chip = document.createElement('span');
                    chip.className = 'custom-color-chip';
                    chip.style.background = themePrefs.custom[key];
                    const meta = document.createElement('span');
                    meta.className = 'custom-color-meta';
                    const name = document.createElement('b');
                    name.textContent = labelText;
                    const hex = document.createElement('small');
                    hex.textContent = themePrefs.custom[key].toUpperCase();
                    meta.append(name, hex);
                    const input = document.createElement('input');
                    input.type = 'color';
                    input.value = themePrefs.custom[key];
                    input.setAttribute('aria-label', labelText);
                    input.oninput = () => {
                        const next = input.value.toLowerCase();
                        themePrefs.custom[key] = next;
                        chip.style.background = next;
                        hex.textContent = next.toUpperCase();
                        saveSettings();
                        syncTheme();
                        applyPreview(customTokens(themePrefs.custom));
                    };
                    item.append(chip, meta, input);
                    grid.append(item);
                }
                applyPreview(customTokens(themePrefs.custom));
                customSection.append(header, grid, preview);
                panel.append(modeSection, customSection);
                return;
            }
            // 2b. Default palette picker (auto: Light/Dark tabs; light/dark: single Default color header)
            const colorSection = document.createElement('div');
            colorSection.className = 'theme-section';
            let activeDot = null;
            if (themePrefs.mode === 'auto') {
                const tabs = document.createElement('div');
                tabs.className = 'theme-tabs';
                for (const target of ['light', 'dark']) {
                    const tab = document.createElement('button');
                    tab.setAttribute('aria-pressed', String(editing === target));
                    const dot = document.createElement('span');
                    dot.className = 'theme-dot';
                    dot.style.background = resolveColorHex(themePrefs[target]);
                    if (editing === target)
                        activeDot = dot;
                    tab.append(dot, target === 'light' ? t.lightDefault : t.darkDefault);
                    tab.onclick = () => {
                        editing = target;
                        renderThemeDialog();
                    };
                    tabs.append(tab);
                }
                colorSection.append(tabs);
            }
            else {
                editing = themePrefs.mode;
                const header = document.createElement('div');
                header.className = 'theme-label-row';
                const title = document.createElement('span');
                title.className = 'theme-label theme-label-with-dot';
                const dot = document.createElement('span');
                dot.className = 'theme-dot';
                dot.style.background = resolveColorHex(themePrefs[editing]);
                activeDot = dot;
                title.append(dot, t.defaultColor);
                header.append(title);
                colorSection.append(header);
            }
            const grid = document.createElement('div');
            grid.className = 'palette-grid';
            const currentColor = themePrefs[editing];
            for (const id of paletteIds) {
                const selected = currentColor === id;
                const item = document.createElement('button');
                item.className = 'palette-item';
                item.setAttribute('aria-pressed', String(selected));
                const swatch = document.createElement('span');
                swatch.className = 'palette-swatch';
                swatch.style.background = paletteHex[id];
                if (selected)
                    swatch.innerHTML = '<svg><use href="#check"/></svg>';
                const name = document.createElement('span');
                name.textContent = t[id];
                item.append(swatch, name);
                item.onclick = () => {
                    themePrefs[editing] = id;
                    saveSettings();
                    syncTheme();
                    renderThemeDialog();
                };
                grid.append(item);
            }
            // Custom single-accent color picker item
            const isCustom = !isPaletteId(currentColor);
            const customItem = document.createElement('button');
            customItem.className = 'palette-item palette-custom';
            customItem.setAttribute('aria-pressed', String(isCustom));
            const customSwatch = document.createElement('span');
            customSwatch.className = isCustom ? 'palette-swatch' : 'palette-swatch rainbow';
            if (isCustom) {
                customSwatch.style.background = resolveColorHex(currentColor);
                customSwatch.innerHTML = '<svg><use href="#check"/></svg>';
            }
            const customLabel = document.createElement('span');
            customLabel.textContent = isCustom ? currentColor.toUpperCase() : t.customColor;
            const picker = document.createElement('input');
            picker.type = 'color';
            picker.value = resolveColorHex(currentColor);
            picker.setAttribute('aria-label', t.customColor);
            const previewLabel = themePrefs.mode === 'auto'
                ? (editing === 'light' ? t.lightDefault : t.darkDefault)
                : t.defaultColor;
            const { preview, applyPreview } = createPreview(previewLabel, colorName(themePrefs[editing]));
            picker.oninput = () => {
                themePrefs[editing] = picker.value.toLowerCase();
                saveSettings();
                syncTheme();
                customItem.setAttribute('aria-pressed', 'true');
                customSwatch.className = 'palette-swatch';
                customSwatch.style.background = picker.value;
                customSwatch.innerHTML = '<svg><use href="#check"/></svg>';
                customLabel.textContent = picker.value.toUpperCase();
                for (const el of grid.querySelectorAll('.palette-item:not(.palette-custom)')) {
                    el.setAttribute('aria-pressed', 'false');
                    el.querySelector('.palette-swatch')?.replaceChildren();
                }
                if (activeDot)
                    activeDot.style.background = picker.value;
                applyPreview(paletteTokens(themePrefs[editing], editing), colorName(themePrefs[editing]));
            };
            customItem.append(customSwatch, customLabel, picker);
            grid.append(customItem);
            applyPreview(paletteTokens(themePrefs[editing], editing), colorName(themePrefs[editing]));
            colorSection.append(grid, preview);
            panel.append(modeSection, colorSection);
        }
        renderThemeDialog();
    }
    function openSettings() {
        modal(t.settings);
        if (current?.newGame) {
            const start = action(t.newGame, current.newGame);
            start.insertAdjacentHTML('afterbegin', '<svg aria-hidden="true"><use href="#plus"/></svg>');
        }
        if (current?.settings) {
            current.settings(content);
            const divider = document.createElement('hr');
            divider.className = 'settings-divider';
            content.append(divider);
        }
        const menu = document.createElement('div');
        menu.className = 'settings-menu';
        function item(icon, text, handler, detail) {
            const el = document.createElement('button');
            el.className = 'choice';
            el.innerHTML = '<svg><use href="#' + icon + '"/></svg>';
            const name = document.createElement('span');
            name.textContent = text;
            el.append(name);
            if (detail) {
                const sub = document.createElement('small');
                sub.textContent = detail;
                el.append(sub);
            }
            el.onclick = handler;
            menu.append(el);
            return el;
        }
        if (current)
            item('backIcon', t.home, () => visitLobby(activeCategory, 'pushState'));
        const soundBtn = item(sound ? 'volume' : 'mute', sound ? t.soundOff : t.soundOn, () => {
            toggleSound();
            soundBtn.querySelector('use').setAttribute('href', sound ? '#volume' : '#mute');
            soundBtn.querySelector('span').textContent = sound ? t.soundOff : t.soundOn;
        });
        const vibBtn = item('vibrateIcon', t.vibration, () => {
            toggleVibration();
            vibBtn.setAttribute('aria-pressed', String(vibration));
            vibBtn.querySelector('small').textContent = vibration ? t.on : t.off;
        }, vibration ? t.on : t.off);
        vibBtn.setAttribute('aria-pressed', String(vibration));
        if (current)
            item('question', t.help, () => current?.help());
        const locale = language === 'auto' ? detectLanguage(navigator.languages) : language;
        item('palette', t.theme, openTheme, themeSummary());
        if (!current)
            item('globe', t.language, openLanguage, languages[locale]);
        content.append(menu);
    }
    const updateBanner = get('#updateBanner');
    const updateText = get('#updateBanner span');
    const updateApply = button('updateApply');
    const updateDismiss = button('updateDismiss');
    let pendingVersion = null;
    let dismissedVersion = null;
    function renderUpdateBanner() {
        updateText.textContent = t.updateReady;
        updateApply.textContent = t.updateNow;
        label('updateDismiss', t.close);
        updateBanner.hidden = !pendingVersion || pendingVersion === dismissedVersion;
    }
    updateApply.onclick = () => {
        const next = pendingVersion ?? String(Date.now());
        const url = new URL(location.href);
        url.searchParams.set('_v', next);
        location.replace(url.toString());
    };
    updateDismiss.onclick = () => {
        dismissedVersion = pendingVersion;
        updateBanner.hidden = true;
    };
    function setupVersionCheck() {
        const cleanUrl = new URL(location.href);
        if (cleanUrl.searchParams.has('_v')) {
            cleanUrl.searchParams.delete('_v');
            history.replaceState(null, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
        }
        const currentVersion = document.querySelector('meta[name="app-version"]')?.content.trim() ?? '';
        if (!currentVersion)
            return;
        let checking = false;
        let lastChecked = 0;
        const check = async (force = false) => {
            if (checking || document.hidden)
                return;
            const now = Date.now();
            if (!force && now - lastChecked < 60_000)
                return;
            checking = true;
            lastChecked = now;
            try {
                const res = await fetch('version.json?t=' + now, { cache: 'no-store' });
                if (!res.ok)
                    return;
                const data = await res.json();
                const remote = isObject(data) && typeof data.version === 'string' ? data.version.trim() : '';
                if (remote && remote !== currentVersion) {
                    pendingVersion = remote;
                    renderUpdateBanner();
                }
            }
            catch {
                // Ignore transient offline or network failures.
            }
            finally {
                checking = false;
            }
        };
        window.setTimeout(() => { void check(true); }, 3000);
        window.setInterval(() => { void check(false); }, 5 * 60_000);
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden)
                void check(false);
        });
    }
    button('language').onclick = openLanguage;
    button('theme').onclick = openTheme;
    button('settings').onclick = openSettings;
    button('help').onclick = () => current?.help();
    get('#back').onclick = event => {
        event.preventDefault();
        visitLobby(activeCategory, 'pushState');
    };
    window.addEventListener('languagechange', () => { if (language === 'auto') {
        closeModal();
        render();
    } });
    colorScheme?.addEventListener?.('change', () => { if (themePrefs.mode === 'auto')
        syncTheme(); });
    window.addEventListener('hashchange', () => route());
    window.addEventListener('popstate', () => route());
    setupVersionCheck();
    route();
}

// --- src/main.ts ---
"use strict";
launch(createCatalog());
