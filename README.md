# k-uuid

상담원에게 읽어 줄 한글 식별자를 로컬에서 만든다. 서버, 단어 사전, 외부 패키지가 필요 없다. 표준 UUID 문자열과 호환되지는 않는다. Web Crypto가 있는 JSON 모듈(import attributes)을 지원하는 브라우저의 보안 컨텍스트 또는 Node.js 22 이상에서 ES 모듈로 사용한다.

## 브라우저 데모

저장소 루트에서 `npm run demo`를 실행하고 [로컬 데모](http://127.0.0.1:4173/)를 연다. 설치나 빌드 없이 Node.js 22 이상으로 실행할 수 있다. 포트를 바꾸려면 `PORT=4174 npm run demo`처럼 지정한다. 중지는 Ctrl+C로 한다.

- 프리셋 변경 시 길이와 표시 형식을 유지하고 발음 규칙과 자모 옵션은 선택한 프리셋으로 초기화한다.
- **세부 옵션**에서 연음과 자음 동화 제한, 허용 자모, 제외 음절을 바꾼다. 구분자 칸을 비우면 붙여 쓴다.
- **생성 목록**은 현재 설정으로 생성한 ID 5개를 보여 준다. **프리셋 비교**는 같은 길이와 표시 형식으로 네 기본 프리셋의 출력을 나란히 확인하는 기능이다.
- **코드 보기**로 현재 설정에 해당하는 JavaScript를 복사한다. 생성과 조합 수 계산은 브라우저에서 실행하며 서버는 정적 파일만 제공한다.

## JavaScript

```js
import KUUID from './index.js';

KUUID.generate();                 // standard 12자
KUUID.generate(8);                // standard 8자
KUUID.generate({ preset: 'dense', length: 12 });

const tickets = KUUID.create({
  preset: 'readable', length: 8, groupSize: 4, separator: '-',
  allowYVowels: false,             // 뱌·뮤 등 제외
  excludeSyllables: ['므', '즈'],
});
const display = tickets.generate();
const key = tickets.normalize(display);
console.log(tickets.info());
```

고객에게는 생성한 표기를 보여 주고, 저장과 조회 양쪽에서 동일한 설정으로 정규화한다. 일반 입력은 기존처럼 `KUUID.normalize('쟈-츄')`로 처리할 수 있다. 맞춤 구분자나 발음 규칙을 쓸 때는 해당 인스턴스의 `normalize`를 쓴다. 정규화는 이전 버전 입력도 받기 때문에 현재 생성 옵션이나 길이를 검증하지 않는다.

## 프리셋 비교

[실제 8자 출력 100행](./comparison.txt)에서 프리셋별 800음절을 집계했다. 무받침 비율은 이번 표본의 관측값이다. 비트 수와 최소 길이는 정규화된 코드의 조합 수로 계산했다.

| 프리셋 | 표본 무받침 | 8자 비트 | 12자 비트 | 122비트 이상 최소 길이 |
| --- | ---: | ---: | ---: | ---: |
| standard | 73.25% | 66.13 | 99.08 | 15 |
| readable | 80.13% | 63.75 | 96.51 | 16 |
| simple | 100% | 52.92 | 79.38 | 19 |
| dense | 15.88% | 81.87 | 122.59 | 12 |

- **standard**는 기본값이다. 받침은 ㄴ ㅁ ㅇ으로 제한하고 절반까지만 허용한다. 연속 받침은 금지한다.
- **readable**은 standard에서 받침 상한을 35%로 내리고 어려운 모음 조합을 제한한다. 8자면 최대 2자에 받침이 붙는다. 뱌·뮤 같은 표기는 가능하다.
- **simple**은 standard에서 받침, 쌍자음, ㅑ ㅕ ㅛ ㅠ를 끈다.
- **dense**는 받침 7개와 연속 받침을 허용하고 받침 비율 상한을 100%로 둔다. 연음·자음 동화 제한은 유지한다.

통화 정확도는 실측 전이다. 8자는 어느 프리셋도 UUID v4의 122비트에 도달하지 않는다. 중복을 허용하지 않는 저장소에는 정규화 키에 고유 제약을 걸고 충돌 시 다시 생성한다. 식별자와 접근 권한 확인은 별도로 처리한다.

## 옵션

`generate(options)`와 `create(options)` 모두 프리셋을 먼저 적용한 뒤 지정한 항목만 덮어쓴다. 자주 쓸 설정은 인스턴스를 재사용한다.

| 옵션 | standard 기본값 | 동작 |
| --- | --- | --- |
| preset | standard | 위 네 이름 중 하나 |
| length | 12 | 구분자를 제외한 1~256의 정수 |
| groupSize | 자동 | 길이가 3의 배수면 3, 아니면 4. 직접 지정할 때는 양의 정수 |
| separator | - | 기호, 공백 또는 빈 문자열 |
| initials | ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ | 초성 후보 |
| vowels | ㅏㅐㅑㅓㅕㅗㅛㅜㅠㅡㅣ | 중성 후보 |
| finals | ㄴㅁㅇ | ㄱㄴㄹㅁㅂㅅㅇ 중 선택. 무받침도 항상 후보 |
| allowDoubleConsonants | true | false면 ㄲ ㄸ ㅃ ㅆ ㅉ 제거 |
| allowYVowels | true | false면 ㅑ ㅕ ㅛ ㅠ 제거 |
| allowFinals | true | false면 무받침만 사용 |
| maxFinalRatio | 0.5 | 0~1. 길이와 곱해 내림한 개수까지 받침 허용 |
| allowConsecutiveFinals | false | false면 연속 받침 금지, 홀수 길이 마지막은 무받침 |
| avoidLiaison | true | 받침 뒤 초성 ㅇ 금지 |
| avoidAssimilation | true | 아래 자음 연결 제한 적용 |
| avoidComplexSyllables | false | true면 ㅑ ㅕ ㅛ ㅠ를 ㄱ ㄴ ㄹ ㅁ ㅂ ㅅ ㅇ ㅎ 뒤에서만 허용 |
| restrictFinalCombinations | true | 받침 글자의 초성·중성을 쉬운 집합으로 제한. dense는 기본 false이고 avoidComplexSyllables가 true이면 명시적으로 덮어쓰지 않는 한 true |
| excludeSyllables | [] | 완성형 한글 음절 배열. 동일한 정규화 키도 함께 제외 |

후보 자모에는 나머지 제한도 함께 적용한다. 예컨대 simple에서 받침을 쓰려면 `allowFinals: true`를 지정한다. 유효한 코드가 없거나 알 수 없는 옵션을 넣으면 예외가 발생한다.

## 구현 및 검증

- [공통 규격 0.4](spec/specification.md)와 [공통 테스트 벡터](spec/test-vectors.json)
- [프리셋](spec/presets.json)과 [발음 규칙](spec/phonetic-rules.json)
- [JavaScript 진입점](javascript/src/index.js)과 [테스트](javascript/test/)

기존 루트 `index.js` 경로를 유지한다. 숫자로 호출한 최근 8개 길이의 생성기를 보관한다. 옵션 객체는 전역 캐시에 넣지 않으므로 반복 사용 시 `create()`로 인스턴스를 재사용한다.

`info()`는 preset, length, 음절 후보 키 수(syllableCount), 정확한 전체 키 수의 십진 문자열(combinationCount), 그 수의 밑이 2인 로그(entropyBits), 2^122개 이상인 첫 길이(recommendedLengthForUUID)를 반환한다. 지원 범위에서 찾지 못하면 null이다. 메타데이터는 인스턴스마다 한 번 계산한다. JS 0.3에서 길이가 256자를 넘었던 호출은 0.4부터 RangeError가 발생한다.

## 재현

- `npm test`로 테스트한다.
- `npm run compare -- 8 100`으로 8자 100행을 새로 뽑는다. 열 순서는 standard, readable, simple, dense다.
- `npm run samples`로 기존 방식의 6·8·12자 비교를 출력한다. [이전 0.2 표본](./samples.txt)은 그대로 보존했다.
