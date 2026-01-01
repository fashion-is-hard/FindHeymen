/* data.js
 * 헤이맨을 찾아라! - 게임 데이터(상점/가중치/기술/반격/에셋 경로)
 * 파일명/키는 현재 폴더 구조 기준(map/, members/, ui/)
 */

export const ASSETS = {
  ui: {
    title: "assets/images/ui/ui_title.png",
  },
  map: {
    bg: "assets/images/map/map_bg.png",
    shops: {
      dessert: "assets/images/map/shop_dessert.png",
      repair: "assets/images/map/shop_repair.png",
      book: "assets/images/map/shop_book.png",
      gukbap: "assets/images/map/shop_gukbap.png",
      arcade: "assets/images/map/shop_arcade.png",
      coffee: "assets/images/map/shop_coffee.png",
      conv: "assets/images/map/shop_conv.png",
      vintage: "assets/images/map/shop_vintage.png",
      park: "assets/images/map/shop_park.png",
      studio: "assets/images/map/shop_studio.png",
      venu: "assets/images/map/shop_venu.png", // 공연장(입장 불가: 멤버 다 찾아야)
    },
  },
  members: {
    doyoungIdle: "assets/images/members/member_doyoung_idle.png",
    isemIdle: "assets/images/members/member_isem_idle.png",
    terryIdle: "assets/images/members/member_terry_idle.png",
    suhoIdle: "assets/images/members/member_suho_idle.png",
  },
};

// 멤버 id(코드용) ↔ 표시명(화면용)
export const MEMBERS = {
  doyoung: { name: "도영", idleKey: "doyoungIdle" },
  isem: { name: "이셈", idleKey: "isemIdle" },
  terry: { name: "테리", idleKey: "terryIdle" },
  suho: { name: "수호", idleKey: "suhoIdle" },
};

// 상점/장소 목록 (맵에서 클릭 가능한 대상)
// - venu(공연장)는 “멤버 전원 포획 후”만 엔딩으로 사용
export const LOCATIONS = [
  { id: "dessert", label: "디저트가게", assetKey: "dessert", type: "shop" },
  { id: "repair", label: "악기수리점", assetKey: "repair", type: "shop" },
  { id: "book", label: "서점", assetKey: "book", type: "shop" },
  { id: "gukbap", label: "국밥집", assetKey: "gukbap", type: "shop" },
  { id: "arcade", label: "오락실", assetKey: "arcade", type: "shop" },
  { id: "coffee", label: "커피전문점", assetKey: "coffee", type: "shop" },
  { id: "conv", label: "편의점", assetKey: "conv", type: "shop" },
  { id: "vintage", label: "빈티지샵", assetKey: "vintage", type: "shop" },
  { id: "park", label: "공원", assetKey: "park", type: "shop" },
  { id: "studio", label: "연습실", assetKey: "studio", type: "shop" },
  // 공연장(특수)
  { id: "venu", label: "공연장", assetKey: "venu", type: "venue" },
];

// 가게별 멤버 등장 가중치(0~5) 확정본
// 형식: locationId: { memberId: weight }
export const ENCOUNTER_WEIGHTS = {
  dessert: { doyoung: 5, isem: 2, terry: 2, suho: 3 },
  repair: { doyoung: 1, isem: 4, terry: 5, suho: 4 },
  book: { doyoung: 3, isem: 0, terry: 0, suho: 0 },
  gukbap: { doyoung: 1, isem: 5, terry: 4, suho: 1 },
  arcade: { doyoung: 1, isem: 1, terry: 4, suho: 4 },
  coffee: { doyoung: 2, isem: 4, terry: 2, suho: 3 },
  conv: { doyoung: 2, isem: 3, terry: 3, suho: 5 },
  vintage: { doyoung: 4, isem: 1, terry: 1, suho: 4 },
  park: { doyoung: 2, isem: 5, terry: 3, suho: 1 },
  studio: { doyoung: 1, isem: 3, terry: 5, suho: 3 },

  // venu는 조우용이 아니라 엔딩 트리거라 가중치 없음(빈 객체)
  venu: {},
};

// 전투 시스템 고정 수치(확정)
export const BATTLE = {
  // 호감도(멤버 게이지)
  affectionStart: 50, // %
  affectionMin: 0,
  affectionMax: 100,

  // 플레이어 HP
  playerHpStart: 100, // %
  playerHpMin: 0,
  playerHpMax: 100,

  // 선호도에 따른 호감도 변화(확정)
  affectionDeltaByPreference: {
    love: +10,     // 매우 선호
    like: +5,      // 선호
    neutral: 0,    // 중립
    dislike: -5,   // 비선호
    hate: -15,     // 매우 비선호
  },

  // 반격(비선호/매우비선호 선택 시)
  counterDamage: 10, // 플레이어 HP -10%
  counterOn: new Set(["dislike", "hate"]), // 반격 발생 조건

  // 기술 제시 규칙(확정)
  offerPerTurn: 3,
  offerGuarantee: {
    atLeastOneGood: true, // 선호/매우선호 최소 1개
    atLeastOneBad: true,  // 비선호/매우비선호 최소 1개
    neverAllGood: true,   // 전부 선호만 X
    neverAllBad: true,    // 전부 비선호만 X
  },
};

// 멤버별 반격 메시지(확정)
export const COUNTERS = {
  doyoung: "도영은 노래 파트 넘기기를 시전했다.",
  isem: "이셈은 이펙터 이상하게 틀기를 시전했다.",
  terry: "테리는 피크로 이마 맞추기를 시전했다.",
  suho: "수호는 심벌 부시기를 시전했다.",
};

// 멤버별 기술 풀(확정)
// preference: love/like/neutral/dislike/hate
// msg: 선택 시 출력(상단 로그)
export const MOVES = {
  doyoung: [
    { name: "편지 써주기", preference: "love", msg: "도영은 매우 감동 받았다" },
    { name: "영화&드라마 얘기 나누기", preference: "love", msg: "도영의 눈이 반짝인다" },
    { name: "고양이 얘기 나누기", preference: "like", msg: "고양이는 귀엽다" },
    { name: "로제마라샹궈 던져주기", preference: "like", msg: "도영이 입맛을 다신다" },
    { name: "카페라떼 던져주기", preference: "like", msg: "도영이 입맛을 다신다" },
    { name: "핫팩 던져주기", preference: "like", msg: "도영은 따뜻한 게 좋다" },
    { name: "아메리카노 던져주기", preference: "neutral", msg: "도영은 별 반응이 없다" },
    { name: "쓰다듬어주기", preference: "neutral", msg: "도영은 별 반응이 없다" },
    { name: "부채질 해주기", preference: "dislike", msg: "도영은 추운 게 싫다" },
    { name: "떡국 던져주기", preference: "hate", msg: "도영은 나이를 먹기 싫다" },
    { name: "귀여워 해주기", preference: "hate", msg: "도영은 자신이 귀엽다는 사실을 부정한다" },
  ],
  isem: [
    { name: "음악 얘기 나누기", preference: "love", msg: "이셈의 눈이 반짝인다" },
    { name: "새로운 장비 던져주기", preference: "love", msg: "이셈의 눈이 반짝인다" },
    { name: "국밥 던져주기", preference: "like", msg: "이셈이 입맛을 다신다" },
    { name: "아메리카노 던져주기", preference: "like", msg: "이셈이 입맛을 다신다" },
    { name: "핫팩 던져주기", preference: "like", msg: "이셈은 따뜻한 게 좋다" },
    { name: "편지 써주기", preference: "like", msg: "이셈이 감동받았다" },
    { name: "카페라떼 던져주기", preference: "neutral", msg: "이셈은 별 반응이 없다" },
    { name: "쓰다듬어주기", preference: "neutral", msg: "이셈은 별 반응이 없다" },
    { name: "영화&드라마 얘기 나누기", preference: "dislike", msg: "이셈은 별 관심이 없다" },
    { name: "떡국 던져주기", preference: "hate", msg: "이셈은 나이를 먹기 싫다" },
    { name: "부채질 해주기", preference: "hate", msg: "이셈은 추운게 싫다" },
  ],
  terry: [
    { name: "뮤즈 콘서트 티켓 던져주기", preference: "love", msg: "테리가 신나서 환호를 지른다" },
    { name: "새로운 장비 던져주기", preference: "love", msg: "테리의 눈이 반짝인다" },
    { name: "고양이 얘기 나누기", preference: "like", msg: "고양이는 귀엽다" },
    { name: "국밥 던져주기", preference: "like", msg: "테리가 입맛을 다신다" },
    { name: "음악 얘기 나누기", preference: "like", msg: "테리가 고개를 끄덕인다" },
    { name: "부채질 해주기", preference: "like", msg: "테리는 시원한 게 좋다" },
    { name: "떡국 던져주기", preference: "neutral", msg: "테리는 별 관심이 없다" }, // (사용자 문구에 맞춰 수정 가능)
    { name: "영화&드라마 얘기 나누기", preference: "dislike", msg: "테리는 별 관심이 없다" },
    { name: "핫팩 던져주기", preference: "dislike", msg: "테리는 더운 게 싫다" },
    { name: "로제마라샹궈 던져주기", preference: "hate", msg: "테리는 매운 걸 먹지 못한다" },
    { name: "쓰다듬어주기", preference: "hate", msg: "테리는 키가 커서 닿지 않는다" },
  ],
  suho: [
    { name: "귀여워해주기", preference: "love", msg: "수호의 기분이 좋아졌다" },
    { name: "여우 닮았다고 말해주기", preference: "love", msg: "수호의 기분이 좋아졌다" },
    { name: "고양이 얘기 나누기", preference: "like", msg: "고양이는 귀엽다" },
    { name: "새로운 장비 던져주기", preference: "like", msg: "수호의 눈이 반짝인다" },
    { name: "카페라떼 던져주기", preference: "like", msg: "수호가 입맛을 다신다" },
    { name: "편지 써주기", preference: "like", msg: "수호가 감동받았다" },
    { name: "떡국 던져주기", preference: "neutral", msg: "수호는 별 반응이 없다" },
    { name: "부채질 해주기", preference: "neutral", msg: "수호는 별 반응이 없다" },
    { name: "영화&드라마 얘기 나누기", preference: "dislike", msg: "수호는 별 관심이 없다" },
    { name: "국밥 던져주기", preference: "dislike", msg: "수호는 입이 짧다" },
    { name: "쓰다듬어주기", preference: "hate", msg: "수호는 키가 커서 닿지 않는다" },
  ],
};

// 탐험/리셋 규칙(너가 말한 로직을 코드에서 쓰기 좋게 옵션화)
export const EXPLORE_RULES = {
  // 힌트 없음. 들어가면 즉시 “있음/없음/뭐하는지” 확인.
  noHints: true,

  // 한 번 들어갔다 나온 가게는 다시 진입 불가(기본)
  lockVisitedShops: true,

  // 단, “멤버 포획 실패로 멤버가 이동”하면 리셋 규칙 적용
  onMemberEscape: {
    // 직전에 들어갔던 가게로 들어가려고 하면 해당 멘트 출력
    blockLastLocationMessage: "00은 다른 곳으로 도망갔다.",
    // 마지막 장소 1곳만 막고, 나머지 가게는 다시 들어갈 수 있도록 리셋
    resetAllExceptLast: true,
  },

  // 공연장 클릭 시
  venueMessage: "멤버들을 모두 찾아야 공연을 볼 수 있어!",
};
