<div align="center">

<img src="docs/icon.svg" width="112" alt="Croquis Timer icon">

# 크로키 타이머 (Croquis Timer)

내 컴퓨터의 참고 사진으로 30초·1분·2분·5분 크로키를 연습하는 무료 오프라인 데스크톱 앱

[![다운로드 — shrimpdev.win](https://img.shields.io/badge/%EB%8B%A4%EC%9A%B4%EB%A1%9C%EB%93%9C-shrimpdev.win-FF7A59)](https://shrimpdev.win/ko/programs/croquis-timer/)
[![Checks](https://github.com/shrimpdev-win/croquis-timer/actions/workflows/check.yml/badge.svg)](https://github.com/shrimpdev-win/croquis-timer/actions/workflows/check.yml)
[![License: GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue)](LICENSE)
[![Version](https://img.shields.io/badge/version-1.1.0-informational)](https://shrimpdev.win/ko/programs/croquis-timer/)
![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-lightgrey)
![Stack](https://img.shields.io/badge/stack-Tauri%202%20%C2%B7%20React%2019-24C8DB)
![Languages](https://img.shields.io/badge/UI-%ED%95%9C%EA%B5%AD%EC%96%B4%20%C2%B7%20English%20%C2%B7%20%E6%97%A5%E6%9C%AC%E8%AA%9E%20%C2%B7%20%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-lightgrey)

**[공식 사이트 및 Windows 다운로드 (shrimpdev.win)](https://shrimpdev.win/ko/programs/croquis-timer/)**

[English](README.md) | **한국어**

</div>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/main-dark.ko.png">
  <img src="docs/screenshots/main-light.ko.png" alt="48px 글래스 탑 리본과 27분 표준 클래스로 연습 중인 크로키 타이머 v1.1 화면">
</picture>

<sub>스크린샷의 예시 사진은 위키미디어 공용의 퍼블릭 도메인·CC0 사진입니다.</sub>

## 다운로드 및 설치

Windows 10·11용 설치 파일은 공식 사이트에서 받습니다.

- 한국어: https://shrimpdev.win/ko/programs/croquis-timer/
- English: https://shrimpdev.win/en/programs/croquis-timer/
- 日本語: https://shrimpdev.win/ja/programs/croquis-timer/
- 简体中文: https://shrimpdev.win/zh/programs/croquis-timer/

모던 커스텀 WebView2 설치 마법사가 현재 사용자 계정에 바로 설치하며(관리자 권한 불필요), Windows 라이트·다크 테마와 한국어·English를 자동 감지하고 **Windows 시작 시 자동 실행** 및 **바탕 화면 바로 가기** 옵션을 제공합니다. 첫 실행에는 차분한 갤러리 빈 캔버스와 48px 상단 리본이 열립니다. **폴더 선택**을 누르거나 이미지 파일을 창에 끌어다 놓거나, **Ctrl+K**로 Spotlight 커맨드 바를 열어 연습을 시작하세요.

| Spotlight 커맨드 바 (`Ctrl+K`) | 라이브러리 미니 갤러리 |
|---|---|
| ![0ms 즉각 개폐 및 한글 초성 검색을 지원하는 Spotlight 커맨드 바](docs/screenshots/spotlight.ko.png) | ![24장 슬라이딩 윈도우 썸네일 그리드와 미리보기·즉시 이동을 지원하는 미니 갤러리](docs/screenshots/library-gallery.ko.png) |

| 타이머 · 클래스 팝오버 (`B`) | 명도 비교 (`V`) |
|---|---|
| ![단일 타이머와 인라인 단계 편집을 제공하는 타이머·클래스 팝오버](docs/screenshots/master-class.ko.png) | ![원본과 회색조를 나란히 비교](docs/screenshots/value-compare.ko.png) |

| ⚙ 설정 |
|---|
| ![언어·테마·소리·항상 위·단축키를 모은 설정 팝오버](docs/screenshots/settings.ko.png) |

## 작업 화면

- **제로-크롬 캔버스 & 48px 정밀 탑 리본**: 상시 사이드바와 하단 컨트롤 바를 걷어내 참고 사진이 창 전체를 채웁니다. 2-Layer Liquid Glass 상단 리본에 라이브러리·타이머/클래스·재생 컨트롤·Spotlight·보기 도구·설정이 정돈되어 있으며, 리본 하단 2px 진행선으로 남은 시간을 한눈에 확인합니다. 리본 빈 공간을 끌어 창을 옮기고 더블클릭해 최대화·복원합니다.
- **0ms Spotlight 커맨드 바 (`Ctrl+K`)**: 지연 없이 즉시 열리고 닫히는 커맨드 팔레트입니다. 한글 초성(`ㅎㅂ`, `ㄱㄹㄷ`, `ㅈㅇ`)과 한·영 퍼지 검색으로 프리셋·클래스·보기 도구·최근 폴더·설정을 키보드만으로 실행합니다.
- **라이브러리 경량 미니 갤러리**: 폴더나 선택한 이미지들을 24장 슬라이딩 페이지 윈도우로 가볍게 훑어보며(수천 장 대용량 폴더에서도 안전), 미리보기와 화살표 탐색으로 원하는 포즈를 골라 스테이지로 바로 이동합니다.
- **온디맨드 글래스 팝오버**: **라이브러리** 팝오버에서 폴더·파일·최근 자료·정렬·필터를, **타이머 · 클래스(`B`)** 팝오버에서 프리셋과 인라인 단계 편집을, **보기 도구** 팝오버에서 흑백·명도·반전·회전·그리드·확대·미니 투명도를, **⚙ 설정** 팝오버에서 언어·테마·소리·단축키를 한곳에서 바꿉니다.
- **다크 옵시디언 & 라이트 웜 알라바스터**: 양 테마 모두 WCAG AA 대비와 `prefers-reduced-transparency`·`prefers-reduced-motion` 접근성을 지원합니다. 처음에는 시스템 언어를 감지하며 **한국어 · English · 日本語 · 简体中文** 중 고른 언어를 기억합니다.

## 사진 선택과 복원

폴더 전체 또는 여러 이미지 파일을 선택할 수 있습니다. 폴더는 하위 폴더 포함 여부와 순차·랜덤 순서를 라이브러리 팝오버에서 설정할 수 있습니다. 순차 모드에서는 `pose_2.jpg`가 `pose_10.jpg`보다 먼저 나옵니다. 데스크톱에서 개별 파일을 선택하면 복원과 재스캔도 선택한 경로만 사용합니다. 연결이 끊긴 드라이브는 다시 연결해 복원하거나 목록에서 제거할 수 있습니다. 브라우저 미리보기에서는 파일 접근 권한을 다시 받기 위해 재선택이 필요합니다.

지원 형식은 **JPEG, PNG, WebP, GIF, BMP, AVIF**입니다. 지원하지 않는 미디어, 손상 파일, 읽을 수 없는 하위 폴더는 화면에서 건수를 확인할 수 있습니다. 앱은 이전 한 장과 다음 두 장을 미리 읽습니다. 숨김·시스템 항목, macOS의 `._*` 메타파일, `Thumbs.db`와 `node_modules` 등은 탐색에서 제외합니다. 데스크톱에서는 사진을 PC에서만 처리하며 설정과 최근 자료 목록(최대 8개)을 로컬 앱 설정 디렉터리에 저장합니다.

- **안 본 사진 우선**(기본 켜짐): 랜덤 순서에서 최근 7일 동안 보지 않은 사진이 먼저 나오고, 본 사진은 뒤로 갑니다. 라이브러리 팝오버에 `최근 7일 본 사진 N / M`이 표시되며 **기록 초기화**로 되돌릴 수 있습니다.
- **X / Delete**: 지금 사진을 이 폴더에서 숨기고 바로 다음 장으로 넘어갑니다. 사진 파일은 지우지 않으며, 라이브러리 팝오버의 `숨긴 사진 N장 · 모두 복원`에서 언제든 되살립니다.

## 단일 타이머와 클래스

상단 리본의 **타이머 · 클래스(`B`)** 팝오버에서 `[단일 | 클래스]`를 슬라이딩 세그먼트로 전환합니다. 단일 타이머에서는 30초, 1분, 2분, 5분 프리셋이나 5초~99분 59초의 사용자 지정 시간을 선택합니다. 클래스 탭에서는 1~6단계의 이름·시간·장수를 비례 단계 바와 인라인 편집기로 바로 수정할 수 있습니다. 클래스를 진행하는 동안 단일 프리셋을 누르면 바로 바뀌지 않고 **진행 중인 클래스를 종료할까요?** 확인을 거칩니다. 사진이 루틴의 총 장수보다 적으면 순서를 반복합니다.

| 기본 클래스 | 단계 | 합계 |
|---|---|---|
| 표준 클래스 | 30초×6 → 1분×6 → 2분×4 → 5분×2 | **18장 · 27분** |
| 워밍업 | 30초×10 → 1분×5 | 15장 · 10분 |

- **시작 전 3초 카운트**와 **장 사이 준비**(없음 / 3초 / 5초 / 10초): 다음 사진을 흐리게 미리 보여 주며 숨을 고를 시간을 줍니다. **바로 시작**으로 건너뛸 수 있습니다.
- **단계 예고**: 클래스 단계가 바뀔 때 `다음 단계: 속사 · 1분 × 6` 배너가 2초 동안 보입니다.
- **시간 연장**: ↑ / ↓로 지금 장의 시간을 15초씩 늘리거나 줄입니다. 글로벌 단축키는 30초를 더합니다.
- **알림 소리 3단계**(끔 / 넘김만 / 카운트 포함), 음량 슬라이더와 미리듣기를 지원합니다. 소리는 우드블록 카운트 틱, 장 넘김, 단계 전환 2음, 세션 완주 3음 차임 4종이며 모두 앱 안에서 합성합니다.

## 세션 완주 리캡과 연습 기록

클래스를 끝까지 마치면 **세션 완주!** 카드가 열립니다. 완주 시간과 장수, 단계별 색 막대, 이번 세션 즐겨찾기, 최근 7일 연습 점과 `연속 N일 · 이번 주 N장 · 누적 N장`을 보여 줍니다. **같은 루틴 한 번 더**, **즐겨찾기만 다시 그리기**로 바로 이어 그릴 수 있고, **리캡 이미지 저장**은 사진을 넣지 않은 1080×1080 PNG 공유 카드를 만듭니다. 연습 기록은 로컬 시간대 기준으로 이 PC에만 저장되며 어디에도 전송하지 않습니다.

## 보기와 미니 창

**V**를 누르면 원색 사진과 명도 사진이 나란히 보입니다. 오른쪽 사진의 명도 배지를 누를 때마다 **회색조 → 2단 노탄 → 3단 명도 → 5단 명도**가 순환하고, 보기 도구 팝오버의 **명도 경계** 슬라이더로 톤의 경계를 조정합니다. 흑백 단독 보기(**G**), 좌우 반전(**F / H**)과 상하 반전(**Shift+F**), 90° 회전(**Q / E**), 3×3·중심 십자·8등신·황금비 그리드(**O**)와 **그리드 색**(흰색 / 어두운색 / 강조색 / 자동)도 지원합니다.

**Ctrl+휠** 또는 **+ / −**로 50~800%까지 1.25배씩 확대·축소하고, 마우스·펜 드래그나 **Space+드래그**로 위치를 옮깁니다. **1**은 100% 배율, **0**은 배율과 위치를 초기화합니다. **집중 모드(Z)**에서는 리본이 숨어도 화면 맨 아래 진행선(선택 시 모서리 시계 포함)이 남아 남은 시간을 알 수 있습니다.

그림 프로그램 옆에 사진을 두려면 **M**을 누르세요. 미니 창은 기본 304×424, 최소 240×300이며 현재 모니터 작업 영역의 70%까지 키울 수 있습니다. 상단 시간을 누르면 재생·일시정지하고, 휠이나 오른쪽 클릭으로 시간 프리셋을 바꿉니다. 투명도(20~100%)와 항상 위 고정을 조절할 수 있고, 프레임리스 모드와 클릭 투과는 **⋯ 미니 창 옵션**에 있습니다. Windows 미니 창에서 **클릭 투과 잠금**을 켜면 아래 그림 프로그램이 클릭을 받습니다. 잠금은 클릭 투과 글로벌 단축키가 실제로 등록되어 있을 때만 켜지므로, 그 단축키로 언제든 풀 수 있습니다.

다시 그릴 사진은 **S**나 별표로 즐겨찾기에 추가하세요. 같은 동작으로 해제할 수 있습니다. 현재 자료에 즐겨찾기가 있으면 라이브러리 팝오버의 **즐겨찾기만 보기**로 모아 봅니다. Windows에서 로컬 사진의 **탐색기에서 열기**를 누르면 원본 파일이 선택됩니다.

## 단축키

**?**를 누르거나 ⚙ 설정의 **단축키 보기**를 누르면 앱 내 단축키와 글로벌 단축키를 한 화면에서 볼 수 있습니다.

| 키 | 동작 |
|---|---|
| Ctrl+K / Cmd+K | Spotlight 커맨드 바 열기·닫기 |
| ? | 단축키 보기 |
| B | 타이머 · 클래스 팝오버 열기·닫기 |
| Ctrl+O / Cmd+O | 폴더 선택 |
| Space / 캔버스 더블클릭 | 재생·일시정지 (더블클릭 재생은 끌 수 있음) |
| ← / → | 이전 장·다음 장 |
| ↑ / ↓ | 지금 장 시간 +15초 / −15초 |
| R | 현재 장 타이머 초기화 |
| X / Delete | 지금 사진을 이 폴더에서 숨김 |
| G / V / F (또는 H) / O | 흑백 / 명도 비교 / 좌우 반전 / 그리드 순환 |
| Shift+F / Q / E | 상하 반전 / 왼쪽 90° / 오른쪽 90° 회전 |
| + / − / Ctrl+휠 | 확대·축소 (50~800%) |
| 1 / 0 | 100% 배율 / 배율과 위치 초기화 |
| Space+드래그 | 확대한 사진 이동 |
| M / Z | 미니 창 전환 / 집중 모드 |
| S | 현재 사진 즐겨찾기 추가·해제 |
| Esc | 열린 Spotlight·팝오버·모달 닫기 또는 집중 모드 해제 |

Windows에서 그림 프로그램에 포커스가 있어도 아래 키를 사용할 수 있습니다. 글로벌 단축키는 기본으로 꺼져 있습니다. ⚙ 설정의 글로벌 단축키 스위치로 켜세요. 기본값은 포토샵·클립 스튜디오 단축키와 겹치지 않게 골랐습니다. 단축키 보기 화면에서 동작마다 새 키를 눌러 바꿀 수 있고, **타블렛 F13–F19** 프리셋은 와콤 익스프레스키 같은 타블렛 버튼에 그대로 매핑됩니다. 다른 앱이 이미 쓰는 키는 그 줄에만 빨간 배지로 표시하며, 나머지 키는 정상 등록됩니다.

| 동작 | 기본값 | 타블렛 F13–F19 |
|---|---|---|
| 재생·일시정지 | Ctrl+Shift+F9 | F13 |
| 이전 장 | Ctrl+Shift+F10 | F14 |
| 다음 장 | Ctrl+Shift+F11 | F15 |
| 미니 창 클릭 투과 잠금·해제 | Ctrl+Shift+F12 | F16 |
| 즐겨찾기 추가·해제 | Ctrl+Shift+S | F17 |
| 지금 장 다시 시작 | Ctrl+Shift+R | F18 |
| 시간 +30초 연장 | Ctrl+Shift+Up | F19 |

## 소스에서 빌드

GPL-3.0 소스 공개 원칙에 따라 누구나 직접 빌드할 수 있습니다. React 19, TypeScript, Vite, Vitest와 Tauri 2를 사용합니다.

- Node.js 22 이상, npm
- Rust stable (MSVC 툴체인), Windows WebView2
- 브라우저 기반 회귀 검사와 시각 QA에는 Edge 또는 Chromium(`CHROMIUM_PATH`로 경로 지정 가능)

```powershell
npm ci
npm run dev          # 브라우저 미리보기
npm run tauri dev    # 데스크톱 앱 개발 실행
```

```powershell
npm run lint:tokens
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml --lib
cargo test --locked --manifest-path installer/Cargo.toml
npm run tauri build  # 기본 NSIS·MSI 번들 빌드
npm run build:setup  # NSIS 페이로드를 모던 커스텀 WebView2 설치 마법사로 래핑
```

토큰 가드(`npm run lint:tokens`)는 하드코딩한 px·색상·블러·금지 전환(`transition: all`, `ease-in`, `scale(0)`)과 레거시 식별자를 막고, UI 서체(Pretendard Variable, SIL Open Font License 1.1)가 로컬 `@font-face`로 번들되어 있는지 검사합니다. 오프라인에서도 같은 글꼴로 표시됩니다.

## 개인정보

사진은 이 PC에서만 읽고 어디에도 올리지 않습니다. 설정, 최근 자료 목록, 연습 기록은 로컬 앱 설정 폴더에만 저장합니다. 네트워크 요청을 보내지 않습니다.

## 라이선스

Copyright © 2026 shrimpdev.

이 프로그램은 [GNU General Public License v3.0 only](LICENSE)로 배포합니다. 함께 포함한 Pretendard 글꼴은 [SIL Open Font License 1.1](src/assets/fonts/OFL.txt)을 따릅니다.
