/**
 * 메일 화면 진입 묶음(0.4.84) — 메일 화면이 열릴 때 읽는 것을 GET /v1/mua/entry **한 번**으로 받아 각 로더가 나눠 쓴다.
 *
 * 다른 화면에서 메일로 옮기면 목록 · 건수(2번) · 라벨 · 설정 · 규칙 · 사서함 사용량(2번)이 따로 나갔다(2026-11-15 사용자 지시
 * "최소 호출로 통합하고 AS 에서 조립해서 응답하게"). 메일 화면(Layout)이 마운트될 때 beginMailScreenEntry 로 걸어 두면,
 * 같은 커밋의 effect 들이 모두 돈 뒤(마이크로태스크) 그때의 거르기로 요청 한 건을 낸다 — 라우트 → 거르기 effect 가 거르기를 바꾼 뒤라 목록 쿼리가 맞다.
 *
 * 각 로더(loadMessages · loadCounts · loadLabels · loadRules · 설정 · 사용량 게이지)는 takeMailScreenEntry 로 자기 조각을 **한 번만** 받는다.
 *   - undefined     : 줄 것이 없다(진입 묶음이 없음 · 이미 가져감 · 쿼리가 다름) → 개별 라우트로 읽는다.
 *   - Promise       : 응답을 기다린다 — 값이 undefined 로 오면(서버 실패 · 옛 서버 · 그 조각만 실패 · 쿼리 불일치) 개별 라우트로 읽는다.
 * 옛 서버(라우트 없음 404)면 이번 세션은 다시 부르지 않고 처음부터 개별 라우트로 읽는다.
 * 나중 동작(폴더 옮기기 · 쪽 넘기기 · 새로고침)은 지금처럼 개별 라우트를 쓴다 — 묶음은 마운트할 때 한 번이다.
 */
import { type ListMessagesParams, type MailScreenEntryData, type MailScreenEntryParams } from "../apis/mailApi";
type Part = keyof MailScreenEntryData;
/** 목록 쿼리를 비교할 열쇠(쪽 · 크기까지) */
export declare function listParamsKey(params: ListMessagesParams): string;
/**
 * 메일 화면이 마운트될 때 부른다. getParams 는 같은 커밋의 effect 가 모두 돈 뒤에 불린다(그때의 거르기 · 계정으로 쿼리를 만든다).
 * 이미 걸어 둔 묶음이 아직 보내기 전이면 그것을 쓴다(같은 커밋에 화면이 둘 마운트돼도 한 건).
 */
export declare function beginMailScreenEntry(getParams: () => MailScreenEntryParams): void;
/**
 * 진입 묶음에서 그 조각을 가져온다(한 번만). match 를 주면 실제로 보낸 쿼리로 그 조각이 쓸 만한지 본다.
 * 돌려주는 값의 뜻은 파일 머리 주석.
 */
export declare function takeMailScreenEntry<K extends Part>(part: K, match?: (params: MailScreenEntryParams) => boolean): Promise<NonNullable<MailScreenEntryData[K]> | undefined> | undefined;
export {};
