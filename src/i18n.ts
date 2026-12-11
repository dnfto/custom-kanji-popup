export type Language = 'ko' | 'en' | 'ja';
export type LanguagePreference = Language | 'auto';
const ko = {
	info: '한자 정보', write: '한자쓰기', components: '모양자', vocab: '포함 단어',
	prev: '이전 한자', next: '다음 한자', loading: '불러오는 중…',
	infoLoading: '한자 정보를 불러오는 중…', infoError: '한자 데이터 파일을 읽을 수 없습니다. 플러그인 데이터 동기화를 확인해 주세요.',
	noMeaning:'등록된 뜻 없음', noInfo: '이 한자의 상세 정보는 등록되어 있지 않습니다.',
	koreanMeaning: '훈음', radical: '부수', strokes: '획수', on: '음독', kun: '훈독', level: '한자검정',
	strokeLoading: '획순 불러오는 중…', strokeError: '획순 데이터 파일을 읽지 못했습니다.',
	strokeOrder: '획순', writingArea: '한자 쓰기 연습 영역', play: '획순 재생', numbers: '획 번호',
	repeat: '반복', clear: '지우기', undo: '실행 취소', speed: '재생 속도', penWidth: '펜 굵기',
	noStroke: '획순 데이터 없음 · 글자 위에서 쓰기 연습은 가능합니다.', resume: '계속', pause: '일시 정지', replay: '다시 재생',
	noComponents: '등록된 모양자 공유 한자가 없습니다.', componentGroup: '{component} 모양자 공유 · {count}자',
	more: '더보기', moreCount: '더보기 ({shown}/{total})',
	searchPlaceholder: '일본어 · 읽기 · 한국어 검색', searchLabel: '포함 단어 검색',
	vocabLoading: '포함 단어를 불러오는 중…', vocabError: '단어 사전 파일을 읽지 못했습니다. 동기화를 확인해 주세요.',
	resultCount: '{count}개 검색 결과 · {stored}/{total}개 저장', emptyVocab: '검색 조건에 맞는 단어가 없습니다.',
	pronunciation: '발음', examples: '용례 ({count})',
	language: '표시 언어', languageDesc: '팝업 및 설정의 표시 언어입니다.', autoLanguage: 'Obsidian 언어 따르기',
	help: '한자를 길게 눌러 정보를 열 수 있습니다. 일반 클릭은 기존 동작을 유지합니다.',
	hold: '길게 누르기 시간', holdDesc: '손가락이나 마우스가 움직이면 팝업을 취소합니다.',
	showNumbers: '획순 번호', repeatPlayback: '획순 반복 재생', command: '선택한 한자 정보 열기', selectKanji: '한자 한 글자를 선택해 주세요.',
	images:'사진', componentImages:'모양자 사진', imageAlt:'한자 이미지', koreanReading:'한자음', schoolGrade:'교육 한자 학년', sources:'데이터 출처', sourceDesc:'공개 데이터: JMdict·KANJIDIC2·KRADFILE, KanjiVG, 한국어 위키낱말사전 및 Tanaka/Tatoeba 용례. 개인 사전이 있으면 우선 사용합니다.',
};
export type Key = keyof typeof ko;
type Messages = Record<Key, string>;
const en: Messages = {
	info:'Kanji information', write:'Writing', components:'Components', vocab:'Vocabulary',
	prev:'Previous kanji', next:'Next kanji', loading:'Loading…',
	infoLoading:'Loading kanji information…', infoError:'Could not read kanji data. Check that the plugin dataset is synced.',
	noMeaning:'No meaning available', noInfo:'No details are recorded for this kanji.',
	koreanMeaning:'Korean meaning', radical:'Radical', strokes:'Stroke count', on:'On reading', kun:'Kun reading', level:'Kanji Kentei',
	strokeLoading:'Loading stroke order…', strokeError:'Could not read stroke-order data.',
	strokeOrder:'Stroke order', writingArea:'Kanji writing practice area', play:'Play stroke order', numbers:'Stroke numbers',
	repeat:'Repeat', clear:'Clear', undo:'Undo', speed:'Playback speed', penWidth:'Pen width',
	noStroke:'No stroke-order data · Writing practice is still available.', resume:'Resume', pause:'Pause', replay:'Replay',
	noComponents:'No related characters share recorded components.', componentGroup:'{component} shared component · {count} characters',
	more:'Show more', moreCount:'Show more ({shown}/{total})',
	searchPlaceholder:'Japanese · reading · Korean', searchLabel:'Search vocabulary',
	vocabLoading:'Loading vocabulary…', vocabError:'Could not read vocabulary data. Check that the dataset is synced.',
	resultCount:'{count} results · {stored}/{total} stored', emptyVocab:'No matching words.',
	pronunciation:'Pronunciation', examples:'Examples ({count})',
	language:'Display language', languageDesc:'Language of the popup and settings.', autoLanguage:'Follow Obsidian language',
	help:'Hold a kanji to open its information. Ordinary clicks retain their normal behavior.',
	hold:'Long-press duration', holdDesc:'Moving your finger or mouse cancels the popup.',
	showNumbers:'Stroke numbers', repeatPlayback:'Repeat stroke animation', command:'Show selected kanji', selectKanji:'Select a kanji character.',
	images:'Images', componentImages:'Component images', imageAlt:'Kanji image', koreanReading:'Korean reading', schoolGrade:'School grade', sources:'Data sources', sourceDesc:'Public data: JMdict, KANJIDIC2, KRADFILE, KanjiVG, Korean Wiktionary and Tanaka/Tatoeba examples. A local personal dataset takes priority.',
};
const ja: Messages = {
	info:'漢字情報', write:'書き取り', components:'構成要素', vocab:'含まれる単語',
	prev:'前の漢字', next:'次の漢字', loading:'読み込み中…',
	infoLoading:'漢字情報を読み込み中…', infoError:'漢字データを読み込めません。プラグインデータの同期を確認してください。',
	noMeaning:'意味は未登録', noInfo:'この漢字の詳細情報は登録されていません。',
	koreanMeaning:'韓国語の意味・音', radical:'部首', strokes:'画数', on:'音読み', kun:'訓読み', level:'漢字検定',
	strokeLoading:'筆順を読み込み中…', strokeError:'筆順データを読み込めません。',
	strokeOrder:'筆順', writingArea:'漢字の書き取り練習エリア', play:'筆順を再生', numbers:'画番号',
	repeat:'繰り返し', clear:'消去', undo:'元に戻す', speed:'再生速度', penWidth:'ペンの太さ',
	noStroke:'筆順データなし・書き取りの練習はできます。', resume:'再開', pause:'一時停止', replay:'再生し直す',
	noComponents:'共通の構成要素を持つ漢字は未登録です。', componentGroup:'{component} を含む漢字・{count}字',
	more:'もっと見る', moreCount:'もっと見る（{shown}/{total}）',
	searchPlaceholder:'日本語・読み・韓国語で検索', searchLabel:'含まれる単語を検索',
	vocabLoading:'単語を読み込み中…', vocabError:'単語データを読み込めません。同期を確認してください。',
	resultCount:'検索結果 {count} 件・{stored}/{total} 件収録', emptyVocab:'条件に一致する単語がありません。',
	pronunciation:'発音', examples:'用例（{count}）',
	language:'表示言語', languageDesc:'ポップアップと設定の表示言語です。', autoLanguage:'Obsidian の言語に従う',
	help:'漢字を長押しすると情報が開きます。通常のクリックは従来通りです。',
	hold:'長押し時間', holdDesc:'指やマウスを動かすとポップアップを取り消します。',
	showNumbers:'画番号', repeatPlayback:'筆順アニメーションを繰り返す', command:'選択した漢字情報を表示', selectKanji:'漢字を一文字選択してください。',
	images:'画像', componentImages:'構成要素の画像', imageAlt:'漢字画像', koreanReading:'韓国漢字音', schoolGrade:'教育漢字の学年', sources:'データの出典', sourceDesc:'公開データ：JMdict・KANJIDIC2・KRADFILE、KanjiVG、韓国語ウィクショナリー、田中コーパス／Tatoeba。個人辞書がある場合は優先します。',
};
export function resolveLanguage(preference: LanguagePreference, appLanguage: string): Language {
	const value = preference === 'auto' ? appLanguage.toLowerCase().split(/[-_]/)[0] : preference;
	return value === 'ko' || value === 'ja' ? value : 'en';
}
export type Translator = (key: Key, params?: Record<string, string | number>) => string;
export function translator(language: Language): Translator {
	const messages = {ko,en,ja}[language];
	return (key,params={}) => messages[key].replace(/\{(\w+)\}/g,(_match:string,name:string)=>String(params[name]??''));
}
const pos: Record<string,[string,string]> = {
	'명사':['Noun','名詞'], '동사':['Verb','動詞'], '형용사':['Adjective','形容詞'], '부사':['Adverb','副詞'],
	'관형사':['Adnominal','連体詞'], '대명사':['Pronoun','代名詞'], '수사':['Numeral','数詞'], '감탄사':['Interjection','感動詞'],
	'접사':['Affix','接辞'], '접두사':['Prefix','接頭辞'], '접미사':['Suffix','接尾辞'], '의존 명사':['Dependent noun','形式名詞'],
	'어미':['Ending','語尾'], '조사':['Particle','助詞'], '보조 동사':['Auxiliary verb','補助動詞'], '보조 형용사':['Auxiliary adjective','補助形容詞'],
	'접속사':['Conjunction','接続詞'], '기타':['Other','その他'],
};
export function translatePos(value:string,language:Language):string {
	if(language==='ko')return value;
	return value.split('·').map(part=>pos[part.trim()]?.[language==='en'?0:1]??part).join(language==='en'?' · ':'・');
}
