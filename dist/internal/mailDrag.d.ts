/**
 * 메일 목록 줄을 끌어 앱 사이드바의 메일함 줄에 놓기(0.4.92).
 *
 * 넓은 화면 목록 표의 줄 앞 손잡이(VDT rowDrag)로 끈다. 놓을 자리(사이드바)는 메일 화면 바깥(앱 셸)이 그리므로,
 * 끄는 동안의 대상 메일 · 받을 수 있는 자리 · 놓았을 때 할 일을 여기 한 벌 쥐고 사이드바는 mailDropHandlers 만 단다.
 * 받을 수 있는 자리는 우클릭 "이동 ▸" 메뉴와 같은 목록(moveTargets)이다 — 끌기 때문에 규칙이 갈리지 않게 목록 화면이 그 목록을 넘긴다.
 * 중요편지함은 폴더가 아니라 별표 모아보기라, 놓으면 별표를 단다(우클릭 "별표" 와 같은 동작 · 같은 감춤 규칙).
 */
import type { DragEvent } from "react";
import type { MailMoveTarget } from "../models/types";
/** 메일 줄을 끌 때 싣는 값의 이름 — 남의 드래그(파일 · 다른 목록 줄)는 받지 않는다. */
export declare const MAIL_DRAG_TYPE = "application/x-mua-mail";
/** 놓을 수 있는 사이드바 자리 — 이동 대상(받은편지함 · 스팸 · 휴지통 · 사용자 메일함) 또는 중요편지함(별표 달기). */
export type MailDropTarget = MailMoveTarget | {
    folder: "starred";
};
/** 끄는 동안 사이드바 줄에 다는 표시 — 소비처가 이 속성에 테두리를 건다(`&[data-mail-drop-over]`). */
export declare const MAIL_DROP_OVER_ATTR = "data-mail-drop-over";
interface ActiveMailDrag {
    accepts: (target: MailDropTarget) => boolean;
    drop: (seqs: number[], target: MailDropTarget) => void;
}
/** 목록 화면이 끌기를 시작할 때(rowDrag.onStart) 부른다. */
export declare function beginMailDrag(drag: ActiveMailDrag): void;
/** 끌기가 끝나면(rowDrag.onEnd — 놓았든 그만뒀든) 부른다. 남은 표시도 지운다. */
export declare function endMailDrag(): void;
/** 이동 대상 목록으로 받을 자리를 정한다 — 목록에 있는 자리만, 중요편지함은 starAllowed 일 때만. */
export declare function mailDropAccepts(moveTargets: MailMoveTarget[], starAllowed: boolean): (target: MailDropTarget) => boolean;
/**
 * 사이드바 줄에 다는 끌어 놓기 처리 — 받을 수 없는 끌기는 그냥 흘린다(브라우저 기본 = 놓기 금지).
 * 받는 동안 줄에 MAIL_DROP_OVER_ATTR 를 단다.
 */
export declare function mailDropHandlers(target: MailDropTarget): {
    onDragOver: (event: DragEvent<HTMLElement>) => void;
    onDragLeave: (event: DragEvent<HTMLElement>) => void;
    onDrop: (event: DragEvent<HTMLElement>) => void;
};
export {};
