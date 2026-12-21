// Text and credits from the original illustrated story.
const storyTextParts = {
  en: {
    scene1: [
      'The Kiso Valley is an oasis of color and life in a remote region of Japan. Its people are celebrated for their valiant samurai, whose feats are legendary.',
      'Takeshi opens his eyes. His piercing gaze brings the garden to life, like a breeze awakening the shimmering water of the pond. He is a prisoner of this scene of beauty.'
    ],
    scene2: [
      'Bored by the landscape, Takeshi’s mind begins to wander. He imagines himself as a glorious warrior, a master of martial arts, wielding his katana to perfection, just like his father and brothers.',
      'Takeshi knew it, and he had accepted it from a very young age… born unable to move his limbs, he could only dream of it.'
    ],
    scene3: [
      'Takeshi’s mother, kind and gentle, brings him into the house. She tells him stories of great martial arts masters, legends, and tales. Every day, she reminds him that even though he cannot move or speak, she believes in him and will always be by his side.',
      'With her beside him, he sadly watches his father and brothers train. Melancholy washes over him. After watching them, his mother brings him to the cherry blossom forest, Takeshi’s favorite place.'
    ],
    scene5: [
      'Takeshi gazed intensely at the cherry blossoms. He imagined that his eyes were a katana, slicing them before they touched the ground.',
      'His mother gasped, astonished. The flowers swirled in the wind, cleanly cut in two. Seeing this feat, she brought Takeshi to Masahiro, a great sage who had mastered the power of the mind.'
    ],
    scene6: [
      'Masahiro, the old master, appeared and reassured him: “True strength is not measured only by the power of our limbs. It lives in our heart, our passion, and our spirit.”',
      'Takeshi doubted the sage’s words, but allowed his curiosity to take over. “Maybe I was right to dream,” he thought. “Will Master Masahiro help me turn my mind into a fearsome weapon?”'
    ],
    scene7: [
      'Proud of his apprentice’s determination, the old master placed a hand on his shoulder: “Your gaze is flawless. Precise and steady. You are ready for the next step.” That night, the full moon, already high in the sky, would become the target of Takeshi’s spirit.',
      'Every good samurai must possess a deep connection with his energy, an impeccable mastery of himself. To become a true warrior, Takeshi knew this, and he guessed what he had to do before his master even said it aloud. “Exactly. You must channel your Chi and project it toward the heavens.”'
    ],
    scene9: [
      'Takeshi channeled his energy again and again. Power surged through him. His chi was an infinite, boiling source, escaping at great speed. Seeing this, Masahiro stopped him and summoned his own energy.',
      'He looked at his apprentice with wisdom. “Power alone is not enough. You must learn to master it, with balance and serenity. Your chi must be in harmony with what matters most to you, young disciple.”'
    ],
    scene10: [
      'After this lesson, Masahiro accompanies Takeshi back to his home. His mother is preparing the lanterns for the spring festival. It is a special moment for Takeshi and his mother, one they spend each year together in a deep and understanding silence. Takeshi looks at her with emotion; he wishes so deeply that he could help her.',
      'Seeing his apprentice’s reaction, the old master Masahiro was struck by a sudden inspiration. He took a few lanterns and brought Takeshi to the pond.'
    ],
    scene11: [
      '“This is the ultimate trial to reach your true destiny,” Masahiro said in a serious tone. “Focus on maintaining the power of your Chi. This will allow you to light the lanterns one by one. Then, you must let the lanterns rise into the sky by freeing them with your katana.”',
      '“If you succeed, you will have mastered the full power of the spirit. This is a sacred power, one that will help you beautify and enrich the bonds with the people dear to you, more surely than if you were merely an ordinary samurai.”'
    ]
  },
  ja: {
    scene1: [
      '木曽の谷は、日本の遠く離れた地にある、色と命に満ちたオアシスです。その地の人々は、伝説となるほどの偉業を成し遂げた勇敢な侍たちで知られていました。',
      'タケシは目を開けます。その鋭いまなざしは、きらめく池の水に命を吹き込むそよ風のように、庭に命を与えます。彼は、この美しい景色の中に閉じ込められていました。'
    ],
    scene2: [
      '景色に退屈したタケシの心は、さまよい始めます。彼は、自分が栄光ある戦士であり、武術の達人で、父や兄たちのように刀を完璧に操る姿を想像します。',
      'タケシはそのことを知っており、幼い頃から受け入れていました……手足を動かすことができない身体で生まれた彼には、夢見ることしかできなかったのです。'
    ],
    scene3: [
      '優しく思いやりのあるタケシの母は、彼を家の中へ連れていきます。彼女は偉大な武術の達人たちの話や、伝説や物語を聞かせてくれます。そして毎日、たとえ動くことも話すこともできなくても、自分は彼を信じており、いつもそばにいると語りかけるのでした。',
      '母と一緒に、タケシは悲しげに、父と兄たちが稽古する姿を見つめます。彼の心は憂いに包まれます。その後、母は彼を桜の森へ連れていきます。そこはタケシが一番好きな場所でした。'
    ],
    scene5: [
      'タケシは桜の花をじっと見つめていました。彼は、自分の目が刀となり、花びらが地面に触れる前に斬っていく姿を想像しました。',
      '母は思わず声を上げ、驚きに目を見張りました。花びらは風の中で舞いながら、はっきりと二つに斬られていたのです。その見事な出来事を目にした母は、タケシを、心の力を極めた偉大な賢者マサヒロのもとへ連れていきました。'
    ],
    scene6: [
      '老いた師マサヒロが現れ、彼を安心させるように言いました。「真の強さは、手足の力だけで測られるものではない。それは、心に、情熱に、そして精神に宿るものなのだ。」',
      'タケシは賢者の言葉を疑っていましたが、好奇心に身を任せることにしました。「もしかすると、夢見ていたことは間違いではなかったのかもしれない」と彼は思いました。「マサヒロ先生は、私の精神を恐るべき武器へと変える手助けをしてくれるのだろうか？」'
    ],
    scene7: [
      '弟子の決意を誇りに思った老いた師は、彼の肩に手を置きました。「お前のまなざしは見事だ。正確で、揺るぎない。次の段階へ進む準備はできている。」その夜、すでに空高く昇っていた満月が、タケシの精神の標的となるのでした。',
      '優れた侍は皆、自らの気との深いつながり、そして非の打ちどころのない自制心を持たなければなりません。真の戦士となるために必要なことを、タケシは知っていました。そして師が口に出す前に、自分が何をすべきかを悟りました。「その通りだ。お前は気を集中させ、天へ向かって放たねばならない。」'
    ],
    scene9: [
      'タケシは何度も何度も自分のエネルギーを集中させました。力が彼の中に満ちていきます。彼の気は、果てしなく湧き上がる熱い泉のように、すさまじい速さであふれ出していました。それを見たマサヒロは彼を止め、自らの気を呼び起こしました。',
      'マサヒロは知恵に満ちたまなざしで弟子を見つめました。「力だけでは十分ではない。均衡と静けさをもって、それを制御することを学ばねばならない。気は、お前にとって大切なものと調和していなければならないのだ、若き弟子よ。」'
    ],
    scene10: [
      'その教えの後、マサヒロはタケシを家まで連れていきます。母はそこで、春祭りのための灯籠を準備していました。それはタケシと母にとって特別な時間であり、二人は毎年、深く通じ合う静けさの中で長いひとときを過ごしていました。タケシは胸をいっぱいにして母を見つめます。彼は、心から母の役に立ちたいと願っていました。',
      '弟子の反応を見た老いた師マサヒロは、突然ひらめきを得ました。彼はいくつかの灯籠を手に取り、タケシを池へ連れていきました。'
    ],
    scene11: [
      '「これこそ、お前の真の運命へ到達するための最後の試練だ」とマサヒロは厳かな声で言いました。「気の力を保つことに集中するのだ。そうすれば、灯籠を一つずつ灯すことができる。そしてその後、刀で灯籠を解き放ち、空へ舞い上がらせるのだ。」',
      '「それを成し遂げれば、お前は精神の力を、その真の強さにおいて極めたことになる。それは神聖な力だ。単なる侍であるよりも確かに、お前の大切な人々との絆を美しくし、豊かにしてくれる力なのだ。」'
    ]
  },
  fr: {
    scene1: [
      'La vallée de Kiso est un oasis de couleur et de vie, dans une région éloignée du Japon. Son peuple y est célébré pour ses valeureux samouraï, dont les prouesses sont légendaires.',
      'Takeshi ouvre les yeux. Son regard perçant donne vie au jardin, comme une brise qui donne vie à l’eau scintillante de l’étang. Il est prisonnier de cette scène de beauté.'
    ],
    scene2: [
      'Ennuyé par le paysage, l’esprit de Takeshi se met à vagabonder. Il imagine qu’il est un glorieux combattant, spécialiste des arts martiaux, maniant son katana à la perfection, comme son père et ses frères.',
      'Takeshi le savait et il l’avait accepté tout jeune… étant né dans l’incapacité de bouger ses membres, il ne pouvait qu’y rêver.'
    ],
    scene3: [
      'La mère de Takeshi, bienveillante et douce, l’amène dans la maison. Elle lui raconte des histoires de grands maîtres d’arts martiaux, des légendes et des contes. Elle lui répète à chaque jour que même s’il ne peut pas bouger ou parler, elle croit en lui et sera toujours présente à ses côtés.',
      'Il regarde, en sa compagnie, avec tristesse, son père et ses frères s’entraîner. La mélancolie l’envahit. Après avoir observé ceux-ci, sa mère l’amène dans la forêt de cerisier, l’endroit favori de Takeshi.'
    ],
    scene5: [
      'Takeshi regardait les fleurs de cerisier avec intensité. Il s’imaginait que ses yeux étaient un katana qui les coupaient avant qu’elles ne touchent le sol.',
      'Sa mère s’exclama, elle était ébahie. Les fleurs virevoltaient dans le vent, nettement tranchées en deux. Devant cet exploit, elle amena Takeshi voir Masahiro, un grand sage qui maîtrise le pouvoir de l’esprit.'
    ],
    scene6: [
      'Masahiro, le vieux maître, apparut et le rassura : « La véritable force ne se mesure pas simplement par la puissance de nos membres. Elle réside dans notre cœur, notre passion, notre esprit ».',
      'Takeshi doutait des paroles du sage, mais laissa sa curiosité l’emporter. «Peut-être que j’avais raison de rêver» se dit-il. «Maître Masahiro m’aidera-t-il à faire de mon esprit, une arme redoutable ?»'
    ],
    scene7: [
      'Fier de la détermination de son apprenti, le vieux maître lui mis une main sur l’épaule : «Ton regard est impeccable. Précis et stable. Tu es prêt pour la prochaine étape ». Ce soir là, la pleine lune, déjà bien haute dans le ciel, serait la cible de l’esprit de Takeshi.',
      'Tout bon samouraï se doit de détenir une connexion profonde avec son énergie, une maîtrise de soi irréprochable pour devenir un véritable combattant, Takeshi le savait et devina ce qu’il devait faire avant que son maître ne le dise tout haut. « Exactement, tu devras canaliser ton Chi et le projeter vers les cieux ».'
    ],
    scene9: [
      'Takeshi canalisait son énergie encore et encore. Le pouvoir l’envahissait. Son chi était une source infinie, bouillante, qui s’échappait à toute vitesse. Voyant cela, Masahiro l’arrêta et invoqua sa propre énergie.',
      'Il regarda son apprenti avec sagesse  « Le pouvoir seul n’est pas suffisant, tu dois apprendre à le maîtriser, avec équilibre et sérénité. Le chi doit être en harmonie avec ce qui est important pour toi, jeune disciple. »'
    ],
    scene10: [
      'Suite à cette leçon, Masahiro accompagne Takeshi vers sa maison. Sa mère y est en train de préparer les lanternes pour le festival du printemps. C’est un moment spécial pour Takeshi et celle-ci, qui y passent un moment dans un silence long et complice à chaque année. Takeshi la regarde avec émotion, il voudrait tant lui rendre service.',
      'Voyant la réaction de son apprenti, le vieux maître Masahiro eut une soudaine inspiration. Il se saisit de quelques lanternes et amena Takeshi vers l’étang.'
    ],
    scene11: [
      '« Voici l’ultime épreuve pour atteindre ta véritable destinée » s’exprima Masahiro d’un ton sérieux. « Concentre toi à maintenir la puissance de ton Chi. Cela te permettra d’allumer les lanternes une à une. Ensuite, tu devrais les laisser s’envoler en les libérant à l’aide de ton katana ».',
      '« Si tu y parviens, tu auras maîtrisé la force de l’esprit dans toute sa puissance. Il s’agit d’un pouvoir sacré, qui saura t’aider à embellir et enrichir les liens avec les personnes qui te sont chères, plus sûrement que si tu étais un simple samouraï. »'
    ]
  }
};

const aboutText = {
  en: "This game is special because it is our first collaboration with an artist. All the background images were hand-drawn, and the story text was written together. Although AI can generate images and text, it is a great pleasure to work with real art to create a game. Hope you enjoy!",
  fr: "Ce jeu est spécial, car c’est notre première collaboration avec un artiste. Toutes les images de fond ont été dessinées à la main, et le texte de l’histoire a été écrit ensemble. Même s’il est agréable de pouvoir générer des images et des textes avec l’IA, c’est un grand plaisir de travailler avec de l’art réel pour créer un jeu. Nous espérons que vous apprécierez !",
  ja: 'このゲームが特別なのは、アーティストとの初めてのコラボレーションだからです。背景画像はすべて手描きで、物語の文章も共同で作りました。AIで画像や文章を生成できる時代ですが、本物のアートと一緒にゲームを作ることには大きな喜びがあります。楽しんでいただけたらうれしいです！',
};
