/**
 * 메일 표시 포맷 유틸.
 */
import type { MailAddress, MailMessageListItem } from "../models/types";
/** "YYYY-MM-DD HH:mm:ss" / ISO 문자열을 Date 로 만든다(실패 시 null). */
export declare function parseMailDate(value: string | null | undefined): Date | null;
/** 목록용 짧은 일시 — 오늘은 HH:mm, 올해는 M월 D일, 그 외 YYYY.MM.DD */
export declare function formatMailListDate(value: string | null | undefined): string;
/** 상세용 전체 일시 — YYYY년 M월 D일 (요일) HH:mm */
export declare function formatMailFullDate(value: string | null | undefined): string;
/** 뒤에서 보내는 메일의 상태 글자 — 보낸편지함 목록의 제목 앞과 상세에 쓴다. 다 보낸 메일은 빈 문자열. */
export declare function sendStateLabel(state: string | null | undefined): string;
/** 상태 글자의 색 — 보내는 중은 눌러 두고, 실패는 빨갛게 세운다. */
export declare function sendStateColor(state: string | null | undefined): string;
/** 결재에 실린 임시보관 메일의 상태 글자 — 결재 중이면 잠겨 있다(서버가 고치기 · 보내기를 막는다). 승인되면 보낸편지함으로 간다. */
export declare function approvalStateLabel(state: string | null | undefined): string;
/** 예약 메일의 제목 머리 — "[예약 10월 12일 09:00] ". 예약이 아니면 빈 문자열. */
export declare function scheduledPrefix(sendAt: string | null | undefined): string;
/** 주소를 "이름 <addr>" 또는 "addr" 로 표시한다. */
export declare function formatAddressLabel(addr: MailAddress | null | undefined): string;
/** 주소 목록을 쉼표로 잇는다. */
export declare function formatAddressList(list: MailAddress[] | undefined): string;
/** 목록 행의 상대(발신자 또는 수신자) 표시명을 만든다. */
export declare function formatCounterpart(row: MailMessageListItem): string;
/** 바이트를 읽기 쉬운 크기로 만든다. */
export declare function formatBytes(bytes: number): string;
/** 쉼표/세미콜론/줄바꿈 구분 주소 문자열을 배열로 나눈다. */
export declare function splitAddressInput(text: string): string[];
