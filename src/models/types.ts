/**
 * 메일(MUA) 모듈 타입 — AS plugins/mua 응답 계약과 일치.
 */

/** 폴더 */
export type MailFolder = "inbox" | "sent" | "draft" | "trash" | "spam" | "custom";
/** 목록 폴더 — starred 는 중요 표시 가상 폴더(휴지통 제외), scheduled 는 예약해 둔 메일(임시보관 가운데 예약 시각이 달린 것) */
export type MailListFolder = MailFolder | "starred" | "scheduled";
/** 수신 프로토콜 */
export type IncomingProtocol = "imap" | "pop3";
/** 계정 범위 — personal=소유자만, shared=같은 회사 전원 */
export type MailAccountScope = "personal" | "shared";
/** 접속 보안 */
export type ConnectionSecurity = "ssl" | "starttls" | "none";

/** 저장된 계정 비밀번호(수정 폼 채우기용, 관리 가능한 사용자만 조회) */
export interface MailAccountSecrets {
    incoming_password: string; // 수신 비밀번호
    smtp_password: string; // SMTP 비밀번호
}

/** 공용 계정 공개 범위(0.4.101) — all=조직 전체, members=지정한 구성원만, units=지정한 부서(하위 포함)만. */
export type MailShareVisibility = "all" | "members" | "units";

/** 메일 계정(비밀번호 제외) */
export interface MailAccount {
    seq: number; // 계정 seq
    account_seq: number; // 소유 사용자(개인=소유자, 공용=등록자)
    scope: MailAccountScope; // 계정 범위
    team_seq?: number; // 소속 팀(공용 계정과 기업메일 사서함; 개인 외부 계정은 0) — 팀별 격리(주입 앱 전용)
    team_name?: string; // 소속 팀 이름(칩 표시용 — 서버가 채운다)
    kind?: string; // "external"(외부 계정) | "hosted"(기업메일 사서함 — 서버 설정은 읽기 전용, 이름·서명만 고친다)
    in_sidebar?: boolean; // 보기 범위(사이드바/셸) 표시 여부 — 관리 다이얼로그는 무시하고 전부 보여준다
    share_visibility?: MailShareVisibility; // 공용 공개 범위(0.4.101 — 서버가 주면) — 조직 전체 / 지정한 구성원 / 지정한 부서
    share_members?: number[]; // 공개 범위가 members 일 때의 구성원 seq
    share_units?: number[]; // 공개 범위가 units 일 때의 부서 seq
    can_manage_share?: boolean; // 공개 범위를 바꿀 수 있는가(그 조직 소유자 · 관리자 — 서버가 준다, 0.4.103)
    can_manage_rules?: boolean; // 공용 계정 — 공용 규칙을 만들 · 고칠 수 있는가(조직 권한 "공용 메일함 · 공용 규칙 관리", 0.4.124)
    name: string; // 표시 이름
    email: string; // 메일 주소
    incoming_protocol: IncomingProtocol; // 수신 프로토콜
    incoming_host: string; // 수신 호스트
    incoming_port: number; // 수신 포트
    incoming_security: ConnectionSecurity; // 수신 보안
    incoming_username: string; // 수신 아이디
    smtp_host: string; // SMTP 호스트
    smtp_port: number; // SMTP 포트
    smtp_security: ConnectionSecurity; // SMTP 보안
    smtp_use_incoming_auth: boolean; // SMTP 인증 = 수신 계정
    smtp_username: string; // SMTP 아이디
    enabled: boolean; // 자동 동기화
    is_default: boolean; // 기본 발신 계정
    sort_order: number; // 표시 순서(관리 다이얼로그에서 드래그로 정한다 — 0=먼저)
    pop3_delete_after_fetch: boolean; // POP3 수신 후 서버 삭제
    imap_mailbox: string; // IMAP 메일함
    sync_interval_min: number; // 동기화 간격(분)
    last_sync_time: string | null; // 마지막 동기화
    last_error: string | null; // 마지막 오류
    signature: string; // 서명(HTML)
    has_incoming_password: boolean; // 수신 비밀번호 저장됨
    has_smtp_password: boolean; // SMTP 비밀번호 저장됨
    can_manage: boolean; // 수정/삭제 가능(개인=소유자, 공용=관리자 또는 등록자)
    /**
     * 표시 이름·서명·기본 발신만 고칠 수 있는지 — 기업메일 사서함(kind=hosted)의 담당자.
     * 사서함 자체(주소·서버)는 팀 관리 › 기업메일 소관이라 can_manage 는 false 지만,
     * 보내는 사람 이름과 서명은 쓰는 사람의 것이라 여기서 고친다(2026-09-07).
     */
    can_edit_profile?: boolean;
    unread_count?: number; // 받은편지함 미읽음
}

/** 주소 */
export interface MailAddress {
    name: string; // 이름
    address: string; // 주소
}

/** 첨부 메타 */
export interface MailAttachment {
    uuid: string; // ES 파일 UUID
    name: string; // 파일명
    mime: string; // MIME
    size: number; // 크기
    content_id?: string; // cid
}

/** 목록 행 */
export interface MailMessageListItem {
    seq: number; // 메시지 seq
    mail_account_seq: number; // 계정
    folder: MailFolder; // 폴더
    prev_folder: MailFolder | null; // 휴지통/스팸함 이전 폴더
    message_id: string | null; // Message-ID
    from_name: string | null; // 발신자 이름
    from_address: string | null; // 발신자 주소
    to_summary: string | null; // 수신자 요약
    subject: string | null; // 제목
    snippet: string | null; // 미리보기
    date_time: string | null; // 일시
    is_read: boolean; // 읽음
    is_starred: boolean; // 중요
    has_attachment: boolean; // 첨부
    has_cc: boolean; // 참조 있음(목록에서 전체 답장 노출 판단)
    mail_folder_seq: number; // 사용자 메일함(folder=custom)
    size: number; // 크기
    send_at?: string | null; // 예약 발송 시각(UTC) — 임시보관함의 예약 메일에만 있다
    send_state?: string | null; // 뒤에서 보내는 메일의 상태(보낸편지함) — sending(보내는 중) · failed(발송 실패) · partial(일부 실패). 다 보냈으면 비어 있다
    approval_state?: string | null; // 결재에 실린 임시보관 메일 — approving(결재 중, 고치기 · 보내기 잠김) · failed(승인 때 못 보냄). 결재와 상관없으면 비어 있다
    // 번역본 보기 상태일 때의 번역 제목(목록 응답 — 서버가 translation_shown 일 때만 채운다). null/없음이면 원문 제목.
    translated_subject?: string | null;
    label_seqs?: number[]; // 내가 단 색상 라벨(mail_label seq) — 라벨을 켠 앱의 서버만 싣는다
    // 대화 묶음(2026-10-20) — 묶어 받은 목록(thread=1)에서만 온다. 이 줄은 대화의 가장 최근 메일이고, thread_count 는 이 목록 거르기에 든 대화의 메일 수다.
    thread_key?: string | null;
    thread_count?: number;
    thread_unread?: number;
}

/** 색상 라벨(사람마다) — 서버 mail_label */
export interface MailLabel {
    seq: number; // 라벨 seq
    mail_account_seq?: number; // 옛 공용 라벨 칸(공용 메일함마다 한 벌, 2026-11-11) — 0.4.108 부터 서버는 늘 0
    team_seq?: number; // 0 = 개인 라벨, 그 외 = 이 조직의 조직 라벨(조직 사람 모두가 쓴다 — 0.4.108)
    scope?: "org" | "personal"; // 서버가 team_seq 로 정해 준다
    name: string; // 이름
    color: string; // 칩 바탕색 #rrggbb
    sort_no: number; // 순서
    /**
     * 자동 분류(0.4.119) — 서버가 세우고 서버가 다는 조직 라벨(업무함: partner 거래처 · customer 고객 · order 주문). 비면 사람이 만든 라벨.
     * 자동 분류는 라벨 꼬리표 대신 갈래 아이콘으로, 별표 · 라벨 탭보다 앞에 서고, 사람이 다는 라벨 메뉴에는 나오지 않는다.
     */
    kind?: string;
}

/** 상세(본문·첨부 포함) */
/** AI 번역 결과(제목·본문) — 서버는 저장하지 않으며 화면이 메시지별로 세션 캐시한다. */
export interface MailTranslation {
    subject: string; // 번역된 제목
    body_html: string; // 번역된 HTML 본문(mode=html — 원문 구조 보존)
    body_text: string; // 번역된 평문(mode=text — 긴 HTML 은 평문으로 낮춰 번역)
    summary: string; // 본문 요약(대상 언어, 1~3문장) — 배너에 보여준다
    mode: "html" | "text"; // 본문 번역 모드
    target?: string; // 대상 언어(저장본)
    time?: string; // 번역 일시(저장본, ISO)
}

export interface MailMessageDetail extends MailMessageListItem {
    from: MailAddress | null; // 발신자
    to: MailAddress[]; // 수신자
    cc: MailAddress[]; // 참조
    bcc: MailAddress[]; // 숨은참조
    reply_to: MailAddress | null; // 회신
    body_html: string; // HTML 본문(원문 — 표시 전 sanitize)
    body_text: string; // 평문
    translation?: MailTranslation | null; // 저장된 AI 번역(한 번 번역하면 서버가 보관)
    translation_shown?: boolean; // 번역본 보기 상태(서버 저장 — 새로고침해도 유지)
    attachments: MailAttachment[]; // 첨부
    in_reply_to: string | null; // In-Reply-To
    references: string[]; // References
    send_error?: string | null; // 예약 발송이 실패한 까닭(임시보관함에 남은 메일)
    scheduled?: { read_receipt: boolean; secure: boolean; hint: string } | null; // 예약해 둔 보내기 옵션(비밀번호는 오지 않는다)
    read_receipt?: boolean; // 수신확인을 켜고 보낸 메일 — 받는 사람별 기록은 mailApi.receipts
    secure?: { hint: string; expires_at: string } | null; // 보안메일로 보낸 메일(힌트 · 열람 기한, 한국 시간)
}

/** 보낸 메일의 받는 사람 한 명 — 열어 봤는지 */
export interface MailReceipt {
    recipient: string; // 받는 사람 주소
    kind: "to" | "cc" | "bcc"; // 받는 사람 / 참조 / 숨은참조
    status: "sent" | "failed"; // failed = 이 사람에게는 보내지 못했다
    open_count: number; // 열어 본 횟수
    first_open_at: string; // 처음 연 때(한국 시간 YYYY-MM-DD HH:mm:ss, 안 열었으면 빈 문자열)
    last_open_at: string; // 마지막으로 연 때
}

/** 폴더별 건수 */
export interface MailFolderCounts {
    inbox_unread: number; // 받은편지함 미읽음
    inbox: number; // 받은편지함
    sent: number; // 보낸편지함
    draft: number; // 임시보관
    trash: number; // 휴지통
    spam: number; // 스팸함
    starred: number; // 중요(휴지통 제외)
    scheduled: number; // 예약(임시보관 건수에서는 빠진다)
    custom: Record<string, number>; // 사용자 메일함별 건수(mail_folder_seq → 건수)
}

/** 접속 테스트 결과 */
export interface MailConnectionTestResult {
    incoming: { ok: boolean; error?: string }; // 수신
    smtp: { ok: boolean; error?: string }; // SMTP
}

/** 동기화 결과 */
export interface MailSyncResult {
    added: number; // 새 메일 수
    skipped: boolean; // 건너뜀
    error?: string; // 오류
    account: MailAccount | null; // 갱신된 계정
}

/** 목록 필터 */
export interface MailFilters {
    mailAccountSeq: number; // 0 = 전체 계정
    folder: MailListFolder; // 폴더(가상 폴더 포함)
    mailFolderSeq: number; // 사용자 메일함 seq(folder=custom 일 때)
    search: string; // 검색어
    unreadOnly: boolean; // 미읽음만
    starredOnly: boolean; // 중요만
    labelSeq: number; // 색상 라벨 하나만(0 = 거르지 않음) — 갈래 탭의 라벨 탭
    /**
     * 라벨 탭 하나가 함께 거르는 같은 이름 라벨들(0.4.74) — 전체 보기에서 개인 "계약" 과 공용 메일함의 "계약" 이 탭 하나다.
     * labelSeq 가 들어 있을 때만 쓴다(아니면 labelSeq 하나로 거른다).
     */
    labelGroup?: number[];
    /**
     * 일시 기간(0.4.128 — 목록 "일시" 머리 칸). 화면 로컬 날짜 "YYYY-MM-DD", 둘 다 그날을 넣는다. 빈 값(생략)이면 그쪽 끝은 열려 있다.
     * 메일함 · 계정 · 목록 탭을 옮기면 검색과 함께 풀린다.
     */
    dateFrom?: string;
    dateTo?: string;
}

/** 페이지 크기 */
export const MAIL_PAGE_SIZE = 50;

/** 화면 상태 */
/** 대화 안의 메일 한 통(상세의 대화 띠) — 서버 GET /messages/:seq/thread 와 같은 꼴. */
export interface MailThreadEntry {
    seq: number;
    folder: string;
    from_name: string | null;
    from_address: string | null;
    to_summary: string | null;
    subject: string | null;
    snippet: string | null;
    date_time: string | null;
    is_read: boolean;
    has_attachment: boolean;
}

export interface MailState {
    accounts: MailAccount[]; // 내 계정 목록
    loadingAccounts: boolean; // 계정 로딩
    folders: MailUserFolder[]; // 사용자 메일함 목록
    rules: MailRule[]; // 규칙 목록
    messages: MailMessageListItem[]; // 목록(누적 페이지)
    total: number; // 서버 총 건수
    page: number; // 마지막으로 받은 페이지
    loadingList: boolean; // 목록 로딩
    filters: MailFilters; // 필터
    selectedSeq: number; // 선택 메시지
    detail: MailMessageDetail | null; // 선택 메시지 상세
    loadingDetail: boolean; // 상세 로딩
    thread: MailThreadEntry[]; // 열어 본 메일이 든 대화의 메일들(오래된 것부터, 한 통뿐이면 빈 배열 — 2026-10-20)
    counts: MailFolderCounts; // 폴더 건수(현재 계정 범위)
    syncingSeqs: number[]; // 동기화 중인 메일 계정 seq 목록(계정별 표시)
    labels: MailLabel[]; // 색상 라벨 — 내 개인 라벨 + 내가 쓰는 공용 메일함의 공용 라벨(config.labels 를 켰을 때만 읽는다)
    lastAccountSeq: number; // 마지막으로 고른 보내는 계정(mail_preference.last_account_seq 사본 — 새 메일 기본값)
    error: string; // 목록 오류
}

/** 계정 등록/수정 폼 */
export interface MailAccountForm {
    seq: number; // 0 = 신규
    is_shared: boolean; // 공용 계정 여부(요청 시 scope 로 변환)
    team_seq: number; // 공용일 때 소속 팀(팀 주입 앱 전용 — 0 이면 서버가 현재 팀)
    share_visibility: MailShareVisibility; // 공용 공개 범위(앱이 renderShareScope 를 줄 때만 고른다 — 0.4.101)
    share_members: number[]; // 지정한 구성원 seq
    share_units: number[]; // 지정한 부서 seq
    name: string; // 표시 이름
    email: string; // 메일 주소
    incoming_protocol: IncomingProtocol; // 수신 프로토콜
    incoming_host: string; // 수신 호스트
    incoming_port: number | ""; // 수신 포트
    incoming_security: ConnectionSecurity; // 수신 보안
    incoming_username: string; // 수신 아이디
    incoming_password: string; // 수신 비밀번호(빈값=유지)
    smtp_host: string; // SMTP 호스트
    smtp_port: number | ""; // SMTP 포트
    smtp_security: ConnectionSecurity; // SMTP 보안
    smtp_use_incoming_auth: boolean; // SMTP 인증 = 수신 계정
    smtp_username: string; // SMTP 아이디
    smtp_password: string; // SMTP 비밀번호(빈값=유지)
    enabled: boolean; // 자동 동기화
    is_default: boolean; // 기본 발신
    pop3_delete_after_fetch: boolean; // POP3 서버 삭제
    imap_mailbox: string; // IMAP 메일함
    sync_interval_min: number; // 동기화 간격
    signature: string; // 서명
    has_incoming_password: boolean; // 저장된 비밀번호 있음(수정 시 안내)
    has_smtp_password: boolean; // 저장된 SMTP 비밀번호 있음
}

/** 작성 첨부(기존 uuid 또는 새 파일 base64) */
export interface ComposeAttachment {
    uuid?: string; // 기존 첨부
    name: string; // 파일명
    mime: string; // MIME
    size: number; // 크기
    content_base64?: string; // 새 파일 내용
    source_message_seq?: number; // uuid 가 가리키는 원문 메시지(전달 — 서버가 그 첨부를 복사한다)
    eml_message_seq?: number; // 이 메시지를 .eml 로 만들어 첨부(복수 전달)
}

/** 작성 모드 */
export type ComposeMode = "new" | "reply" | "replyAll" | "forward" | "draft";

/** 작성 폼 */
export interface ComposeForm {
    seq: number; // 임시보관 seq(0=신규)
    mode: ComposeMode; // 작성 모드
    mail_account_seq: number; // 발신 계정
    to: string; // 받는 사람(쉼표 구분)
    cc: string; // 참조
    bcc: string; // 숨은참조
    subject: string; // 제목
    body_html: string; // 본문
    attachments: ComposeAttachment[]; // 첨부
    in_reply_to: string; // 답장 대상 Message-ID
    references: string[]; // References
    showCcBcc: boolean; // 참조/숨은참조 노출
    scheduled: boolean; // 예약 발송 — 지금 보내지 않고 send_at 에 보낸다
    send_at: string; // 예약 시각("YYYY-MM-DD HH:mm", 이 기기의 시간대)
    read_receipt: boolean; // 수신확인 — 받는 사람이 열어 본 때를 보낸 메일에서 본다
    secure: boolean; // 보안메일 — 받는 사람이 링크를 열어 비밀번호를 넣어야 본다
    secure_password: string; // 보안메일 열람 비밀번호(4자 이상)
    secure_hint: string; // 받는 사람에게 보이는 비밀번호 힌트
    /**
     * 본문 아래 서명 칸(config.signatureBelowEditor, 0.3.153) — signature_place 가 비면 쓰지 않는다(서명은 본문 안에 그대로).
     * "end" = 본문 끝에, "before_quote" = 답장 · 전달의 인용문 앞에 다시 넣는다.
     */
    signature_html: string;
    signature_place: "" | "end" | "before_quote";
}

/** 발송/임시저장 요청 본문 */
export interface ComposeRequest {
    mail_account_seq: number; // 발신 계정
    seq?: number; // 임시보관 seq
    to: string[]; // 받는 사람
    cc: string[]; // 참조
    bcc: string[]; // 숨은참조
    subject: string; // 제목
    body_html: string; // 본문
    attachments: {
        uuid?: string;
        name: string;
        mime: string;
        content_base64?: string;
        source_message_seq?: number;
        eml_message_seq?: number;
    }[]; // 첨부
    in_reply_to?: string | null; // In-Reply-To
    references?: string[]; // References
    send_at?: string | null; // 예약 발송 시각(ISO) — 있으면 임시보관함에 예약으로 둔다
    read_receipt?: boolean; // 수신확인(발송 때만)
    secure?: { password: string; hint?: string } | null; // 보안메일(발송 때만)
}

/** 계정 저장 요청 본문(폼에서 변환) */
/** 기업메일 사서함 프로필 수정 요청 — 서버가 이 세 필드만 받는다(주소·서버 설정은 팀 관리 › 기업메일). */
export interface MailHostedProfileRequest {
    name: string; // 보내는 사람 이름
    signature: string; // 서명(HTML)
    is_default: boolean; // 기본 발신 계정
    share_visibility?: MailShareVisibility; // 공용 사서함 공개 범위(0.4.103 — can_manage_share 이고 앱이 칸을 줄 때만)
    share_members?: number[];
    share_units?: number[];
}

export type MailAccountRequest = Omit<
    MailAccountForm,
    "seq" | "has_incoming_password" | "has_smtp_password" | "incoming_port" | "smtp_port" | "is_shared" | "team_seq" | "share_visibility" | "share_members" | "share_units"
> & {
    share_visibility?: MailShareVisibility; // 공용일 때만 싣는다(앱이 공개 범위 칸을 줄 때)
    share_members?: number[];
    share_units?: number[];
    scope: MailAccountScope; // 개인/공용(폼 is_shared 에서 변환)
    team_seq?: number; // 공용일 때 소속 팀(생략 시 서버가 현재 팀)
    seq?: number; // 테스트 시 저장값 참조용
    incoming_port?: number; // 포트(빈값이면 서버 기본)
    smtp_port?: number; // 포트
};

/** 주소록 연락처 */
export interface MailContact {
    seq: number; // seq
    account_seq: number; // 소유자(개인) / 등록자(공용)
    scope: "personal" | "shared"; // 개인/공용
    name: string; // 이름
    email: string; // 메일 주소
    organization: string; // 소속
    phone: string; // 전화번호
    memo: string; // 메모
    is_favorite: boolean; // 즐겨찾기
    source?: string; // 넣은 길 — "mail"(메일 읽기 화면의 추가 아이콘) · ""(직접 추가)
    label_seqs?: number[]; // 단 라벨(메일 라벨과 같은 라벨 — 공용 연락처는 남의 라벨 seq 도 섞여 있다)
    created_time?: string; // 등록 일시
    updated_time?: string; // 수정 일시
    can_manage?: boolean; // 수정/삭제 가능(개인=소유자, 공용=관리자·등록자)
}

/** 연락처 등록/수정 요청 */
export type MailContactRequest = Partial<
    Pick<MailContact, "name" | "email" | "organization" | "phone" | "memo" | "is_favorite" | "scope" | "label_seqs">
> & { source?: "mail" };

/** 연락처 폼 */
export interface MailContactForm {
    seq: number; // 0 = 신규
    name: string; // 이름
    email: string; // 메일 주소
    organization: string; // 소속
    phone: string; // 전화번호
    memo: string; // 메모
    is_favorite: boolean; // 즐겨찾기
    is_shared: boolean; // 공용 주소록
    can_manage: boolean; // 수정/삭제 가능(수정 모드 안내용)
    label_seqs: number[]; // 단 라벨(남의 라벨 seq 도 그대로 둔다)
}

/** 사용자 메일함 */
export interface MailUserFolder {
    seq: number; // seq
    account_seq: number; // 소유자(개인) / 등록자(공용)
    scope: "personal" | "shared"; // 개인/공용
    team_seq?: number; // 소속 팀(공용 계정과 기업메일 사서함; 개인 외부 계정은 0) — 팀별 격리(주입 앱 전용)
    team_name?: string; // 소속 팀 이름(칩 표시용 — 서버가 채운다)
    kind?: string; // "external"(외부 계정) | "hosted"(기업메일 사서함 — 서버 설정은 읽기 전용, 이름·서명만 고친다)
    in_sidebar?: boolean; // 보기 범위(사이드바/셸) 표시 여부 — 관리 다이얼로그는 무시하고 전부 보여준다
    name: string; // 이름
    sort_order: number; // 정렬
    icon: string; // 아이콘 키(@ehfuse/taskbox PROJECT_ICON_OPTIONS, 빈 값=기본 폴더)
    color: string; // 아이콘 색(hex, 빈 값=기본)
    can_manage?: boolean; // 수정/삭제 가능(개인=소유자, 공용=관리자·등록자)
    message_count?: number; // 메일 수
    total_size?: number; // 메일 크기 합계(bytes)
    unread_count?: number; // 미읽음 수(사이드바 배지)
}

/** 규칙 조건 */
export interface MailRuleCondition {
    field: "from" | "to" | "subject" | "body"; // 대상
    op: "contains" | "not_contains" | "equals" | "starts" | "ends"; // 비교
    value: string; // 값
}

/** 규칙 동작 */
export interface MailRuleActions {
    move_to?: "inbox" | "spam" | "trash" | "custom"; // 이동
    mail_folder_seq?: number; // 이동할 메일함
    mark_read?: boolean; // 읽음으로 표시
    star?: boolean; // 중요 표시
    label_seqs?: number[]; // 붙일 색상 라벨(개인 라벨 · 그 공용 메일함의 공용 라벨, 0.4.105)
}

/** 규칙 */
export interface MailRule {
    seq: number; // seq
    account_seq: number; // 만든 사람(개인 규칙이면 주인)
    mail_account_seq?: number; // 0 = 개인 규칙, 그 외 = 이 공용 메일 계정의 공용 규칙 — 그 계정을 쓰는 사람 모두가 본다(0.4.123)
    can_manage?: boolean; // 고칠 수 있나 — 공용 규칙은 그 조직의 "공용 메일함 · 공용 규칙 관리" 권한(0.4.124). false 면 보기만
    name: string; // 이름
    enabled: boolean; // 사용
    sort_order: number; // 순서
    match: "all" | "any"; // 조건 결합
    stop_processing: boolean; // 맞으면 뒤 규칙 중단
    conditions: MailRuleCondition[]; // 조건
    actions: MailRuleActions; // 동작
}

/** 규칙 요청 */
export type MailRuleRequest = Partial<
    Pick<MailRule, "mail_account_seq" | "name" | "enabled" | "sort_order" | "match" | "stop_processing" | "conditions" | "actions">
>;

/** 규칙 폼 */
export interface MailRuleForm {
    seq: number; // 0 = 신규
    mail_account_seq: number; // 규칙을 걸 메일 — 0 = 내 메일(개인 규칙), 그 외 = 그 공용 메일 계정(공용 규칙)
    name: string; // 이름
    enabled: boolean; // 사용
    match: "all" | "any"; // 조건 결합
    stop_processing: boolean; // 맞으면 뒤 규칙 중단
    conditions: MailRuleCondition[]; // 조건
    move_to: "" | "inbox" | "spam" | "trash" | "custom"; // 이동("" = 이동 안 함)
    mail_folder_seq: number; // 이동할 메일함
    mark_read: boolean; // 읽음으로 표시
    star: boolean; // 중요 표시
    label_seqs: number[]; // 붙일 라벨
}

/** 규칙 폼 미리 채움(우클릭 "규칙 만들기") — hints 는 저장되지 않고 보낸 사람 값 후보(주소/이름)로만 쓴다 */
export type MailRuleFormPrefill = Partial<MailRuleForm> & {
    hints?: { from_address?: string; from_name?: string; subject?: string; to?: string };
};

/** 이동 대상 */
export type MailMoveTarget = { folder: "inbox" | "spam" | "trash" } | { folder: "custom"; mail_folder_seq: number };

/** 이동 메뉴 선택지 1건(우클릭 "이동 ▸"·상세 ⋮ "이동 ▸" 공용) */
export interface MailMoveTargetOption {
    key: string; // 고유 키
    label: string; // 표시 이름("(공용)" 표기 포함)
    target: MailMoveTarget; // 이동 대상
    folder?: MailUserFolder; // 사용자 메일함이면 그 메일함(아이콘/색)
}
