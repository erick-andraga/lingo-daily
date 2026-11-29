// Everyday phrases and common questions, grouped by situation.
// Taught a few at a time in their own daily lesson, separate from single words.
//
// Japanese entries: [phrase, kana reading, romaji, meaning, note (optional)]
// French entries:   [phrase, meaning, note (optional)]
//
// Keep each meaning unique within a language, so quiz answers aren't ambiguous.

const JAPANESE_PHRASES = {
  'Meeting people': [
    ['お名前は何ですか。', 'おなまえは なんですか。', 'onamae wa nan desu ka?', "What's your name?"],
    ['私はケンです。', 'わたしは ケンです。', 'watashi wa Ken desu.', "I'm Ken.", 'swap in your own name'],
    ['よろしくお願いします。', 'よろしく おねがいします。', 'yoroshiku onegaishimasu.', 'Pleased to meet you. (polite)'],
    ['どこから来ましたか。', 'どこから きましたか。', 'doko kara kimashita ka?', 'Where are you from?'],
    ['アメリカから来ました。', 'アメリカから きました。', 'Amerika kara kimashita.', "I'm from America.", 'swap in your own country'],
    ['元気です。', 'げんきです。', 'genki desu.', "I'm fine."],
    ['日本語を勉強しています。', 'にほんごを べんきょうしています。', 'nihongo o benkyō shite imasu.', "I'm studying Japanese."],
    ['仕事は何ですか。', 'しごとは なんですか。', 'shigoto wa nan desu ka?', 'What do you do for work?'],
    ['趣味は何ですか。', 'しゅみは なんですか。', 'shumi wa nan desu ka?', 'What are your hobbies?'],
    ['何歳ですか。', 'なんさいですか。', 'nansai desu ka?', 'How old are you?'],
  ],
  'Common questions': [
    ['トイレはどこですか。', 'トイレは どこですか。', 'toire wa doko desu ka?', 'Where is the bathroom?'],
    ['これは何ですか。', 'これは なんですか。', 'kore wa nan desu ka?', 'What is this?'],
    ['いくらですか。', 'いくらですか。', 'ikura desu ka?', 'How much is it?'],
    ['今何時ですか。', 'いま なんじですか。', 'ima nanji desu ka?', 'What time is it?'],
    ['英語を話せますか。', 'えいごを はなせますか。', 'eigo o hanasemasu ka?', 'Can you speak English?'],
    ['写真を撮ってもいいですか。', 'しゃしんを とっても いいですか。', 'shashin o tottemo ii desu ka?', 'May I take a photo?'],
    ['日本語で何と言いますか。', 'にほんごで なんと いいますか。', 'nihongo de nan to iimasu ka?', 'How do you say it in Japanese?'],
    ['どういう意味ですか。', 'どういう いみですか。', 'dō iu imi desu ka?', 'What does it mean?'],
    ['大丈夫ですか。', 'だいじょうぶですか。', 'daijōbu desu ka?', 'Are you okay?'],
    ['Wi-Fiはありますか。', 'ワイファイは ありますか。', 'waifai wa arimasu ka?', 'Is there Wi-Fi?'],
    ['何がおすすめですか。', 'なにが おすすめですか。', 'nani ga osusume desu ka?', 'What do you recommend?'],
  ],
  'Getting around': [
    ['駅はどこですか。', 'えきは どこですか。', 'eki wa doko desu ka?', 'Where is the station?'],
    ['ここはどこですか。', 'ここは どこですか。', 'koko wa doko desu ka?', 'Where am I?', 'literally "where is here?"'],
    ['遠いですか。', 'とおいですか。', 'tōi desu ka?', 'Is it far?'],
    ['歩いて行けますか。', 'あるいて いけますか。', 'aruite ikemasu ka?', 'Can I walk there?'],
    ['この電車は東京に行きますか。', 'この でんしゃは とうきょうに いきますか。', 'kono densha wa Tōkyō ni ikimasu ka?', 'Does this train go to Tokyo?'],
    ['切符を一枚ください。', 'きっぷを いちまい ください。', 'kippu o ichimai kudasai.', 'One ticket, please.'],
    ['まっすぐ行ってください。', 'まっすぐ いってください。', 'massugu itte kudasai.', 'Go straight ahead, please.'],
    ['右に曲がってください。', 'みぎに まがってください。', 'migi ni magatte kudasai.', 'Turn right, please.', 'left: ひだり (hidari)'],
  ],
  'Eating out': [
    ['二人です。', 'ふたりです。', 'futari desu.', 'There are two of us.'],
    ['メニューをください。', 'メニューを ください。', 'menyū o kudasai.', 'The menu, please.'],
    ['これをください。', 'これを ください。', 'kore o kudasai.', "I'll have this, please."],
    ['水をください。', 'みずを ください。', 'mizu o kudasai.', 'Water, please.'],
    ['とても美味しいです。', 'とても おいしいです。', 'totemo oishii desu.', "It's very tasty."],
    ['肉が食べられません。', 'にくが たべられません。', 'niku ga taberaremasen.', "I can't eat meat."],
    ['お会計お願いします。', 'おかいけい おねがいします。', 'okaikei onegaishimasu.', 'The check, please.'],
    ['カードで払えますか。', 'カードで はらえますか。', 'kādo de haraemasu ka?', 'Can I pay by card?'],
  ],
  Shopping: [
    ['見ているだけです。', 'みているだけです。', 'mite iru dake desu.', "I'm just looking."],
    ['もっと安いのはありますか。', 'もっと やすいのは ありますか。', 'motto yasui no wa arimasu ka?', 'Do you have a cheaper one?'],
    ['試着してもいいですか。', 'しちゃくしても いいですか。', 'shichaku shitemo ii desu ka?', 'Can I try it on?'],
    ['これにします。', 'これに します。', 'kore ni shimasu.', "I'll take this one."],
    ['袋はいりません。', 'ふくろは いりません。', 'fukuro wa irimasen.', "I don't need a bag."],
  ],
  'When you get stuck': [
    ['分かりません。', 'わかりません。', 'wakarimasen.', "I don't understand."],
    ['分かりました。', 'わかりました。', 'wakarimashita.', 'Got it. / I understand.'],
    ['もう一度お願いします。', 'もういちど おねがいします。', 'mō ichido onegaishimasu.', 'One more time, please.'],
    ['ゆっくり話してください。', 'ゆっくり はなしてください。', 'yukkuri hanashite kudasai.', 'Please speak slowly.'],
    ['書いてください。', 'かいてください。', 'kaite kudasai.', 'Please write it down.'],
    ['ちょっと待ってください。', 'ちょっと まってください。', 'chotto matte kudasai.', 'Please wait a moment.'],
    ['日本語が少し話せます。', 'にほんごが すこし はなせます。', 'nihongo ga sukoshi hanasemasu.', 'I speak a little Japanese.'],
  ],
  'Small talk': [
    ['お腹が空きました。', 'おなかが すきました。', 'onaka ga sukimashita.', "I'm hungry."],
    ['疲れました。', 'つかれました。', 'tsukaremashita.', "I'm tired."],
    ['楽しかったです。', 'たのしかったです。', 'tanoshikatta desu.', 'I had fun.'],
    ['いい天気ですね。', 'いい てんきですね。', 'ii tenki desu ne.', 'Nice weather, isn\'t it?'],
    ['本当ですか。', 'ほんとうですか。', 'hontō desu ka?', 'Really?'],
    ['私もです。', 'わたしもです。', 'watashi mo desu.', 'Me too.'],
  ],
  Emergencies: [
    ['助けて！', 'たすけて！', 'tasukete!', 'Help!'],
    ['道に迷いました。', 'みちに まよいました。', 'michi ni mayoimashita.', "I'm lost."],
    ['気分が悪いです。', 'きぶんが わるいです。', 'kibun ga warui desu.', "I don't feel well."],
    ['病院はどこですか。', 'びょういんは どこですか。', 'byōin wa doko desu ka?', 'Where is the hospital?'],
    ['警察を呼んでください。', 'けいさつを よんでください。', 'keisatsu o yonde kudasai.', 'Please call the police.'],
  ],
};

const FRENCH_PHRASES = {
  'Meeting people': [
    ['Comment vous appelez-vous ?', "What's your name?", "informal: Comment tu t'appelles ?"],
    ["Je m'appelle Paul.", "I'm Paul.", 'swap in your own name'],
    ['Ravi de vous rencontrer.', 'Pleased to meet you. (polite)', 'Ravie if you are a woman'],
    ["D'où venez-vous ?", 'Where are you from?', "informal: Tu viens d'où ?"],
    ['Je viens des États-Unis.', "I'm from the United States.", 'swap in your own country'],
    ['Je vais bien, merci.', "I'm fine."],
    ["J'apprends le français.", "I'm learning French."],
    ['Que faites-vous dans la vie ?', 'What do you do for work?'],
    ['Quels sont vos loisirs ?', 'What are your hobbies?'],
    ['Quel âge avez-vous ?', 'How old are you?'],
  ],
  'Common questions': [
    ['Où sont les toilettes ?', 'Where is the bathroom?'],
    ["Qu'est-ce que c'est ?", 'What is this?'],
    ['Combien ça coûte ?', 'How much is it?'],
    ['Quelle heure est-il ?', 'What time is it?'],
    ['Vous parlez anglais ?', 'Can you speak English?'],
    ['Je peux prendre une photo ?', 'May I take a photo?'],
    ['Comment dit-on ça en français ?', 'How do you say it in French?'],
    ["Qu'est-ce que ça veut dire ?", 'What does it mean?'],
    ['Vous allez bien ?', 'Are you okay?'],
    ['Il y a du wifi ?', 'Is there Wi-Fi?'],
    ["Qu'est-ce que vous me conseillez ?", 'What do you recommend?'],
  ],
  'Getting around': [
    ['Où est la gare ?', 'Where is the station?'],
    ['Où suis-je ?', 'Where am I?'],
    ["C'est loin ?", 'Is it far?'],
    ['On peut y aller à pied ?', 'Can I walk there?', 'literally "can one go there on foot?"'],
    ['Ce train va à Paris ?', 'Does this train go to Paris?'],
    ["Un billet, s'il vous plaît.", 'One ticket, please.'],
    ['Allez tout droit.', 'Go straight ahead.'],
    ['Tournez à droite.', 'Turn right.', 'left: à gauche'],
  ],
  'Eating out': [
    ["Une table pour deux, s'il vous plaît.", 'A table for two, please.'],
    ["La carte, s'il vous plaît.", 'The menu, please.'],
    ['Je vais prendre ça.', "I'll have this."],
    ["De l'eau, s'il vous plaît.", 'Water, please.'],
    ["C'est délicieux !", "It's delicious!"],
    ['Je ne mange pas de viande.', "I don't eat meat."],
    ["L'addition, s'il vous plaît.", 'The check, please.'],
    ['Je peux payer par carte ?', 'Can I pay by card?'],
  ],
  Shopping: [
    ['Je regarde seulement.', "I'm just looking."],
    ['Vous avez moins cher ?', 'Do you have something cheaper?'],
    ["Je peux l'essayer ?", 'Can I try it on?'],
    ['Je le prends.', "I'll take it."],
    ["Je n'ai pas besoin de sac.", "I don't need a bag."],
  ],
  'When you get stuck': [
    ['Je ne comprends pas.', "I don't understand."],
    ["J'ai compris.", 'Got it. / I understand.'],
    ["Vous pouvez répéter, s'il vous plaît ?", 'Can you repeat that, please?'],
    ["Plus lentement, s'il vous plaît.", 'More slowly, please.'],
    ["Vous pouvez l'écrire ?", 'Can you write it down?'],
    ["Un moment, s'il vous plaît.", 'One moment, please.'],
    ['Je parle un peu français.', 'I speak a little French.'],
  ],
  'Small talk': [
    ["J'ai faim.", "I'm hungry.", 'literally "I have hunger"'],
    ['Je suis fatigué.', "I'm tired.", 'fatiguée if you are a woman'],
    ['Je me suis bien amusé.', 'I had fun.', 'amusée if you are a woman'],
    ["Il fait beau aujourd'hui.", "The weather's nice today."],
    ["C'est vrai ?", 'Really?'],
    ['Moi aussi.', 'Me too.'],
  ],
  Emergencies: [
    ['Au secours !', 'Help!'],
    ['Je suis perdu.', "I'm lost.", 'perdue if you are a woman'],
    ['Je ne me sens pas bien.', "I don't feel well."],
    ["Où est l'hôpital ?", 'Where is the hospital?'],
    ['Appelez la police !', 'Call the police!'],
  ],
};

window.PHRASES = {
  ja: Object.entries(JAPANESE_PHRASES).flatMap(([cat, list]) =>
    list.map(([phrase, kana, romaji, meaning, note]) => ({
      id: 'ja:p:' + phrase,
      lang: 'ja',
      deck: 'phrases',
      cat,
      main: phrase,
      sub: `${kana} · ${romaji}`,
      note: note || '',
      say: kana,
      meaning,
    }))
  ),
  fr: Object.entries(FRENCH_PHRASES).flatMap(([cat, list]) =>
    list.map(([phrase, meaning, note]) => ({
      id: 'fr:p:' + phrase,
      lang: 'fr',
      deck: 'phrases',
      cat,
      main: phrase,
      sub: note || '',
      note: '',
      say: phrase,
      meaning,
    }))
  ),
};
