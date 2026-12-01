실행 방법

1. 터미널에서 서버를 켭니다.
python C:\work\agent-engine\serve.py 9081
2. 브라우저에서 http://localhost:9081/ 을 엽니다. 폰트를 구글 폰트에서 받아오므로 인터넷 연결이 필요합니다.
3. 제가 테스트하려고 같은 포트(9081)로 서버를 이미 켜 두었습니다. 포트가 사용 중이라는 오류가 나면 다른 번호(9082 등)로 실행하세요.

조작법

- Space: 재생과 일시정지입니다.
- ← / →: 한 단계(입력, 계획, 실행, 점검)씩 이동합니다.
- 점화 순서표: 하단 차트를 드래그하면 원하는 시점으로 이동합니다. 행을 누르면 그 서브 에이전트를 따라갑니다.
- Orbit 체크: 3D 모델을 돌려 볼 수 있습니다.
- 발표나 영상용: 주소 끝에 ?layout=figure를 붙이면 모델만 보이는 깔끔한 카드 화면이 됩니다.

파일은 C:\work\agent-engine\js\mechanisms\agent.js이고, 문구는 거기서 수정할 수 있습니다. 서버를 끄려면 실행한 터미널에서 Ctrl+C를 누르세요.

블로그 시작 화면

블로그 홈에 처음 들어오면 엔진을 삼각형 조각으로 만든 시작 화면이 먼저 나옵니다. 화면을 누르면 엔진으로 가까이 다가가면서 조각이 흩어지고, 다 사라진 뒤 블로그가 보입니다.

- 코드: agent-engine\js\splash.js(화면), agent-engine\js\splash-boot.js(홈에서 띄우는 부분)
- 홈에 붙인 곳: src\pages\index.astro의 head와 body 맨 위·맨 아래. 헤더의 △ 버튼은 src\components\Header.astro에 있습니다.
- 엔진이 다 모이면 "Welcome"이 한 줄 필기체로 써집니다(agent-engine\js\lettering.js). 글씨 위치·기울기는 splash.js의 `T`에서 바꿉니다. 색은 먹색 한 가지이고 다크 모드에서는 밝은 색이 됩니다.
- 색은 엔진 모델의 색을 그대로 씁니다. 블로그가 다크 모드면 다크 색으로 나옵니다. 바탕은 블로그 바탕색입니다.
- 한 탭에서 처음 들어올 때만 나옵니다. 새로고침하면 안 나오고, 헤더의 △ 버튼을 누르면 다시 나옵니다.
- 조각 크기와 간격은 splash.js의 `S`(gap, size 등)에서, 시간은 맨 위 INTRO_MS, ENTER_MS, RETURN_MS에서 바꿉니다.
- 고친 뒤에는 python work\agent-engine\export_to_blog.py를 실행해야 블로그에 반영됩니다.

자동차 시작 화면(블로그 홈의 시작 화면)

엔진 대신 지붕을 연 메르세데스-AMG SL 43을 삼각형 조각으로 만든 시작 화면입니다. 아직 블로그 홈에는 붙이지 않았고, 예시 페이지에서만 볼 수 있습니다.

- 홈(/)이 이 화면을 씁니다(agent-engine\js\splash-boot.js가 car-splash.js를 불러옵니다). 예전 엔진 시작 화면 코드는 agent-engine\js\splash.js에 남아 있습니다(지금은 쓰지 않음). 동작 줄이기 설정에서는 처음 방문 때 나오지 않고, 버튼으로 열면 달리는 대신 짧게 사라집니다.
- 코드: agent-engine\js\car-splash.js(화면)와 agent-engine\js\car\ 폴더(차 모델)입니다.
  - body.js: 차체 곡면, 휠 아치와 실내 구멍, 운전석 문, 라이트·그릴 같은 색 구역, 차체에 그리는 선
  - parts.js: 휠, 앞 유리, 사이드미러, 올라온 스포일러, 배기구
  - cabin.js: 시트, 대시보드, 핸들, 문 안쪽
  - sl.js: 색과 기본으로 보는 방향을 정하고 위 셋을 합칩니다.
- 치수는 미터입니다. x는 앞바퀴 축에서 뒤쪽으로, y는 바닥에서 위로, z는 차의 왼쪽(운전석 쪽)으로 잽니다.
- 조각 크기와 간격은 car-splash.js의 `S`에서, 색은 sl.js의 `C`에서 바꿉니다.
- 화면을 누르면 약 7초: 운전석 문이 열리고 → 카메라가 문 쪽으로 돌아 들어가 운전석에 앉고(문은 닫힘) → 잠깐 정면을 본 뒤 → 차가 급발진하며 조각이 하얗게 사라지고 블로그가 나옵니다. 가는 도중 한 번 더 누르면 빨리 넘어갑니다. 시간 배분과 카메라 위치는 car-splash.js의 `drivePose` 위쪽 주석과 `OUT`, `EYE`, `AHEAD`, `RUN`에서 바꿉니다.
- 차 위에 "Welcome"이 한 줄 필기체로 써집니다(agent-engine\js\lettering.js). 차가 다 모이면 써지기 시작하고, 클릭하면 가장 먼저 사라집니다. 위치와 크기는 car-splash.js의 `T`(up: 화면 가운데에서 위로 얼마나, fill: 화면 너비 중 차지하는 몫)에서 바꾸고.
- 고친 뒤에는 엔진과 같이 python work\agent-engine\export_to_blog.py를 실행해야 예시 페이지에 반영됩니다.
- 검토용 미리보기 페이지(car-preview)는 연결하면서 지웠습니다. car-splash.js가 돌려주는 `setView`, `setDoor`, `scrub`은 남아 있어, 홈에서 필요하면 쓸 수 있습니다.
