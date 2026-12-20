// French, English and Japanese, matching the portal's siteLanguage preference.
const copy = {
  court: ['Terrain de boccia', 'Boccia court', 'ボッチャコート'],
  scores: ['Tableau des scores', 'Scoreboard', 'スコア'],
  end: ['Manche', 'End', 'エンド'],
  you: ['Vous', 'You', 'あなた'],
  red: ['Rouge', 'Red', '赤'],
  blue: ['Bleu', 'Blue', '青'],
  cpu: ['Ordi', 'CPU', 'CPU'],
  remaining: ['Balles restantes', 'Balls left', '残りの球数'],
  sound: ['Son', 'Sound', 'サウンド'],
  fullscreen: ['Plein écran', 'Full screen', '全画面'],
  settings: ['Réglages', 'Settings', '設定'],
  access: ['Accès', 'Controls', '操作方法'],
  aim: ['Direction', 'Aim', '方向'],
  power: ['Puissance', 'Power', '強さ'],
  left: ['Viser à gauche', 'Aim left', '左を狙う'],
  right: ['Viser à droite', 'Aim right', '右を狙う'],
  weaker: ['Diminuer la puissance', 'Less power', '弱くする'],
  stronger: ['Augmenter la puissance', 'More power', '強くする'],
  throw: ['Lancer', 'Throw', '投げる'],
  top: ['Vue du haut', 'Top view', '真上から'],
  ramp: ['Rampe', 'Ramp', 'ランプ'],
  close: ['Fermer', 'Close', '閉じる'],
  mode: ['Mode de jeu', 'Players', 'プレイモード'],
  solo: ['Contre l’ordinateur', 'Play the computer', 'コンピューター対戦'],
  local: ['2 sur cet appareil', '2 on this device', 'この端末で2人'],
  manual: ['Tactile ou souris', 'Touch or mouse', 'タッチ・マウス'],
  touch: ['Tactile', 'Touch', 'タッチ'],
  switch: ['Switch', 'Switch', 'スイッチ'],
  gaze: ['Regard', 'Eye gaze', '視線'],
  sweep: ['Durée du balayage', 'Sweep time', '移動時間'],
  dwell: ['Temps de fixation', 'Dwell time', '注視時間'],
  language: ['Langue', 'Language', '言語'],
  reduce: ['Caméra fixe', 'Keep camera still', 'カメラを固定'],
  restart: ['Recommencer', 'Restart', '最初から'],
  apply: ['Continuer', 'Continue', '続ける'],
  start: ['Nouvelle partie', 'New match', '新しい試合'],
  next: ['Manche suivante', 'Next end', '次のエンド'],
  manualHelp: [
    'Touchez le terrain pour viser ou utilisez les flèches. Appuyez sur Lancer. La barre d’espace démarre le balayage à une switch.',
    'Tap the court to aim or use the arrow keys, then select Throw. Press Space to start single-switch scanning.',
    'コートをタップするか矢印キーで狙い、「投げる」を選びます。スペースキーでスイッチ操作を開始します。'
  ],
  switchHelp: [
    'Avec la switch (Espace ou Entrée), appuyez une fois pour commencer, une autre fois pour choisir la direction, puis une dernière fois pour lancer.',
    'Use your switch (Space or Enter). Press once to start, again to lock direction, then once more to set power and throw.',
    'スイッチ（スペースまたは Enter）を押して開始し、もう一度押して方向を決め、最後に強さを選んで投げます。'
  ],
  gazeHelp: [
    'Avec une commande oculaire qui déplace la souris, fixez un point du terrain pour viser, puis fixez Lancer. Quittez un bouton du regard avant de le réutiliser.',
    'Use an eye tracker that moves the pointer. Dwell on the court to aim, then dwell on Throw. Look away from a button before selecting it again.',
    'ポインターを動かす視線入力装置でコート上の目標を注視し、「投げる」を注視します。同じボタンを再度選ぶには一度視線を外します。'
  ],
  rules: [
    'Le cercle jaune indique où la balle s’arrêterait sans collision. Visez la balle blanche. Le côté le plus éloigné rejoue. Chaque balle plus proche que la meilleure balle adverse vaut un point. Trois manches de trois balles par côté.',
    'The yellow ring shows where a clear shot would stop. Aim for the white jack. The side farther away plays again. Each ball closer than the opponent’s best scores one point. Play three ends with three balls per side.',
    '黄色の輪は衝突しない場合の停止位置です。白い球を狙います。遠い側が次に投げ、相手の最も近い球より近い球は1球1点です。各3球、全3エンドです。'
  ],
  turn: ['À vous de jouer', 'Your turn', 'あなたの番'],
  redTurn: ['Au tour des rouges', 'Red to throw', '赤の番'],
  blueTurn: ['Au tour des bleus', 'Blue to throw', '青の番'],
  hint: ['Visez la balle blanche', 'Aim for the white ball', '白い球を狙おう'],
  thinking: ['L’ordinateur vise…', 'Computer aiming…', 'コンピューターが狙っています…'],
  rolling: ['Balle en jeu', 'Ball in play', '投球中'],
  out: ['Hors du terrain', 'Out of bounds', 'コート外'],
  distance: ['Distance à la balle blanche', 'Distance to the jack', '白い球までの距離'],
  scan: ['Balayer', 'Scan', '開始'],
  lock: ['Choisir', 'Lock aim', '決定'],
  chooseAim: ['Choisissez la direction', 'Choose direction', '方向を決める'],
  choosePower: ['Choisissez la puissance', 'Choose power', '強さを決める'],
  draw: ['Égalité', 'Draw', '引き分け'],
  win: ['Victoire !', 'You win!', '勝ちました！'],
  lose: ['L’ordinateur gagne', 'Computer wins', 'コンピューターの勝ち'],
  redWins: ['Les rouges gagnent', 'Red wins', '赤の勝ち'],
  blueWins: ['Les bleus gagnent', 'Blue wins', '青の勝ち'],
  noWebGL: [
    'Impossible de charger le terrain 3D. Vérifiez que WebGL 2 est activé dans votre navigateur, puis rechargez la page.',
    'The 3D court could not load. Check that your browser supports WebGL 2 and reload the page.',
    '3Dコートを読み込めませんでした。ブラウザーで WebGL 2 が有効か確認し、ページを再読み込みしてください。'
  ]
};

export function translate(language, key) {
  return copy[key][['fr', 'en', 'ja'].indexOf(language)];
}
