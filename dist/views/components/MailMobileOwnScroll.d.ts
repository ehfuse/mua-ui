/**
 * 하단 탭(페이지 모드) 메일 목록 — 자기 스크롤을 가진 VDT 가상 목록(0.3.168, 2026-10-19 업무함 사용자 지정 "모바일 메일 목록도 아트릭트 홈처럼").
 *
 * 받은 메일을 모두 그리던 카드 목록(MailMobileList)은 메일이 수천 통이면 무거웠다 — 보이는 줄만 그린다.
 * 목록 칸은 화면 맨 위(셸 앱바 밑)부터 끝까지 크기 · 자리가 그대로이고, 앱바(셸)와 덮개(탭 · 계정 줄)를 위에 겹쳐 띄운다.
 * 목록 첫머리는 [앱바 + 덮개] 높이만큼 비우고, 목록을 민 만큼(0 ~ 그 높이) 둘을 함께 올린다 — 올리면 그만큼 내려온다.
 * 칸 크기가 바뀌지 않아 짧은 목록에서도 떨리지 않는다. 접힌 양은 문서 루트의 --appbar-hidden 에 적는다(셸 앱바가 읽는다).
 *
 * 0.3.174(2026-10-19 사용자 지정 "앱바만 접히고 탭은 고정되고 전체 선택부터 목록은 스크롤되면 좋겠다"):
 *  · 접히는 양은 앱바 높이까지다.
 *  · 0.3.175(같은 날 사용자 지정 "그냥 탭도 접히게 하고 머리를 스크롤 안에 넣어"): 탭(listHead)과 계정 줄(listToolbar)을 가상 목록의 첫 줄로 그려
 *    메일과 함께 브라우저가 직접 굴린다(JS 늦음 없음). 겹쳐 띄우는 덮개(head)는 이제 쓰지 않는다(주면 예전처럼 앱바 밑에 뜬다).
 *  · 메일을 고른 동안(pinToolbar) 계정 줄이 위로 지나가면 같은 줄을 앱바 밑(다 접혔으면 화면 맨 위)에 붙여 보인다 — 일괄 작업 단추가 사라지지 않게.
 *  · 목록이 비면(다른 탭 · 거르기) 접힘을 처음으로 되돌린다 — 빈 화면은 스크롤이 없어 접힌 앱바와 비워 둔 첫머리가 남았다.
 *  · 0.3.176(같은 날 사용자 지정 "머리 접힘 자연스럽게 · 새로고침 깜빡임"): 앱이 appBarSlot 을 주면 앱바도 첫 줄 안(그 자리)에 그린다 —
 *    앱바 · 탭 · 계정 줄이 모두 메일과 함께 브라우저가 직접 굴려 늦음 · 접힘 계산이 없다(목록 중간에서 앱바가 먼저 내려오는 동작은 없다).
 *    당겨서 새로고침은 onRefresh 를 주면 페이지를 다시 읽지 않고 목록만 다시 읽는다(하얀 화면 깜빡임이 없다).
 *  · 0.3.177(같은 날 사용자 지적 "스크롤 올라갈 때 머리 안 열림"): 머리(앱바 + 탭)가 화면 밖으로 다 나가면 같은 머리를 위에 숨겨 띄우고
 *    올리는 만큼 내려 보인다(내리면 숨긴다). 맨 위로 돌아와 띄운 머리와 목록 안 머리의 자리가 같아지는 순간(스크롤 0) 목록 안으로 돌려준다 —
 *    앱바는 하나라 자리(appBarSlot)만 옮긴다. 맨 위 구간은 그대로 목록과 함께 굴러간다(늦음 없음).
 *  · 0.3.178(같은 날 사용자 지적 "메일로 갈 때 머리 깜빡임 · 전체 선택 행까지 머리에"): 머리에 계정 줄(전체 선택)까지 넣는다(띄운 머리도 셋이 함께).
 *    가상 목록은 처음 몇 프레임 줄을 그리지 않아(크기를 먼저 잰다) 목록 안 머리가 없는 틈에 머리가 통째로 사라졌다 — 그동안은 띄운 머리를 맨 위(숨김 0)에 둔다.
 *    메일을 고른 동안(pinToolbar)은 띄운 머리가 계정 줄까지는 숨지 않는다(일괄 작업 단추).
 *
 * 끝에 닿으면 다음 쪽을 읽는다 — 읽는 중에 끝 알림이 오면 기억했다가 읽기가 끝나면 바로 읽는다(가상 목록은 같은 길이에서 끝 알림을 한 번만 준다).
 */
import { type MouseEvent, type ReactNode } from "react";
import type { MailLabel, MailMessageListItem } from "../../models/types";
import type { MuaMobileOwnScroll } from "../../types/config";
interface MailMobileOwnScrollProps {
    config: MuaMobileOwnScroll;
    head?: ReactNode;
    listHead?: ReactNode;
    listToolbar?: ReactNode;
    pinToolbar?: boolean;
    onRefresh?: () => Promise<void>;
    rows: MailMessageListItem[];
    loading: boolean;
    loadingMore: boolean;
    hasMore: boolean;
    onLoadMore: () => void;
    emptyMessage: string;
    onSelect: (row: MailMessageListItem) => void;
    onToggleStar: (row: MailMessageListItem) => void;
    checkedSeqs: Set<number>;
    onToggleCheck: (seq: number) => void;
    onRowContextMenu?: (row: MailMessageListItem, event: MouseEvent) => void;
    labels: MailLabel[];
}
/** 자기 스크롤 메일 목록 */
export declare function MailMobileOwnScroll({ config, head, listHead, listToolbar, pinToolbar, onRefresh, rows, loading, loadingMore, hasMore, onLoadMore, emptyMessage, onSelect, onToggleStar, checkedSeqs, onToggleCheck, onRowContextMenu, labels, }: MailMobileOwnScrollProps): import("react").JSX.Element;
export {};
