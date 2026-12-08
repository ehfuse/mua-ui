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
    incoming_password: string;
    smtp_password: string;
}
/** 공용 계정 공개 범위(0.4.101) — all=조직 전체, members=지정한 구성원만, units=지정한 부서(하위 포함)만. */
export type MailShareVisibility = "all" | "members" | "units";
/** 메일 계정(비밀번호 제외) */
export interface MailAccount {
    seq: number;
    account_seq: number;
    scope: MailAccountScope;
    team_seq?: number;
    team_name?: string;
    kind?: string;
    in_sidebar?: boolean;
    share_visibility?: MailShareVisibility;
    share_members?: number[];
    share_units?: number[];
    can_manage_share?: boolean;
    can_manage_rules?: boolean;
    name: string;
    email: string;
    incoming_protocol: IncomingProtocol;
    incoming_host: string;
    incoming_port: number;
    incoming_security: ConnectionSecurity;
    incoming_username: string;
    smtp_host: string;
    smtp_port: number;
    smtp_security: ConnectionSecurity;
    smtp_use_incoming_auth: boolean;
    smtp_username: string;
    enabled: boolean;
    is_default: boolean;
    sort_order: number;
    pop3_delete_after_fetch: boolean;
    imap_mailbox: string;
    sync_interval_min: number;
    last_sync_time: string | null;
    last_error: string | null;
    signature: string;
    has_incoming_password: boolean;
    has_smtp_password: boolean;
    can_manage: boolean;
    /**
     * 표시 이름·서명·기본 발신만 고칠 수 있는지 — 기업메일 사서함(kind=hosted)의 담당자.
     * 사서함 자체(주소·서버)는 팀 관리 › 기업메일 소관이라 can_manage 는 false 지만,
     * 보내는 사람 이름과 서명은 쓰는 사람의 것이라 여기서 고친다(2026-09-07).
     */
    can_edit_profile?: boolean;
    unread_count?: number;
}
/** 주소 */
export interface MailAddress {
    name: string;
    address: string;
}
/** 첨부 메타 */
export interface MailAttachment {
    uuid: string;
    name: string;
    mime: string;
    size: number;
    content_id?: string;
}
/** 목록 행 */
export interface MailMessageListItem {
    seq: number;
    mail_account_seq: number;
    folder: MailFolder;
    prev_folder: MailFolder | null;
    message_id: string | null;
    from_name: string | null;
    from_address: string | null;
    to_summary: string | null;
    subject: string | null;
    snippet: string | null;
    date_time: string | null;
    is_read: boolean;
    is_starred: boolean;
    has_attachment: boolean;
    has_cc: boolean;
    mail_folder_seq: number;
    size: number;
    send_at?: string | null;
    send_state?: string | null;
    approval_state?: string | null;
    translated_subject?: string | null;
    label_seqs?: number[];
    thread_key?: string | null;
    thread_count?: number;
    thread_unread?: number;
}
/** 색상 라벨(사람마다) — 서버 mail_label */
export interface MailLabel {
    seq: number;
    mail_account_seq?: number;
    team_seq?: number;
    scope?: "org" | "personal";
    name: string;
    color: string;
    sort_no: number;
    /**
     * 자동 분류(0.4.119) — 서버가 세우고 서버가 다는 조직 라벨(업무함: partner 거래처 · customer 고객 · order 주문). 비면 사람이 만든 라벨.
     * 자동 분류는 라벨 꼬리표 대신 갈래 아이콘으로, 별표 · 라벨 탭보다 앞에 서고, 사람이 다는 라벨 메뉴에는 나오지 않는다.
     */
    kind?: string;
}
/** 상세(본문·첨부 포함) */
/** AI 번역 결과(제목·본문) — 서버는 저장하지 않으며 화면이 메시지별로 세션 캐시한다. */
export interface MailTranslation {
    subject: string;
    body_html: string;
    body_text: string;
    summary: string;
    mode: "html" | "text";
    target?: string;
    time?: string;
}
export interface MailMessageDetail extends MailMessageListItem {
    from: MailAddress | null;
    to: MailAddress[];
    cc: MailAddress[];
    bcc: MailAddress[];
    reply_to: MailAddress | null;
    body_html: string;
    body_text: string;
    translation?: MailTranslation | null;
    translation_shown?: boolean;
    attachments: MailAttachment[];
    in_reply_to: string | null;
    references: string[];
    send_error?: string | null;
    scheduled?: {
        read_receipt: boolean;
        secure: boolean;
        hint: string;
    } | null;
    read_receipt?: boolean;
    secure?: {
        hint: string;
        expires_at: string;
    } | null;
}
/** 보낸 메일의 받는 사람 한 명 — 열어 봤는지 */
export interface MailReceipt {
    recipient: string;
    kind: "to" | "cc" | "bcc";
    status: "sent" | "failed";
    open_count: number;
    first_open_at: string;
    last_open_at: string;
}
/** 폴더별 건수 */
export interface MailFolderCounts {
    inbox_unread: number;
    inbox: number;
    sent: number;
    draft: number;
    trash: number;
    spam: number;
    starred: number;
    scheduled: number;
    custom: Record<string, number>;
}
/** 접속 테스트 결과 */
export interface MailConnectionTestResult {
    incoming: {
        ok: boolean;
        error?: string;
    };
    smtp: {
        ok: boolean;
        error?: string;
    };
}
/** 동기화 결과 */
export interface MailSyncResult {
    added: number;
    skipped: boolean;
    error?: string;
    account: MailAccount | null;
}
/** 목록 필터 */
export interface MailFilters {
    mailAccountSeq: number;
    folder: MailListFolder;
    mailFolderSeq: number;
    search: string;
    unreadOnly: boolean;
    starredOnly: boolean;
    labelSeq: number;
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
export declare const MAIL_PAGE_SIZE = 50;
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
    accounts: MailAccount[];
    loadingAccounts: boolean;
    folders: MailUserFolder[];
    rules: MailRule[];
    messages: MailMessageListItem[];
    total: number;
    page: number;
    loadingList: boolean;
    filters: MailFilters;
    selectedSeq: number;
    detail: MailMessageDetail | null;
    loadingDetail: boolean;
    thread: MailThreadEntry[];
    counts: MailFolderCounts;
    syncingSeqs: number[];
    labels: MailLabel[];
    lastAccountSeq: number;
    error: string;
}
/** 계정 등록/수정 폼 */
export interface MailAccountForm {
    seq: number;
    is_shared: boolean;
    team_seq: number;
    share_visibility: MailShareVisibility;
    share_members: number[];
    share_units: number[];
    name: string;
    email: string;
    incoming_protocol: IncomingProtocol;
    incoming_host: string;
    incoming_port: number | "";
    incoming_security: ConnectionSecurity;
    incoming_username: string;
    incoming_password: string;
    smtp_host: string;
    smtp_port: number | "";
    smtp_security: ConnectionSecurity;
    smtp_use_incoming_auth: boolean;
    smtp_username: string;
    smtp_password: string;
    enabled: boolean;
    is_default: boolean;
    pop3_delete_after_fetch: boolean;
    imap_mailbox: string;
    sync_interval_min: number;
    signature: string;
    has_incoming_password: boolean;
    has_smtp_password: boolean;
}
/** 작성 첨부(기존 uuid 또는 새 파일 base64) */
export interface ComposeAttachment {
    uuid?: string;
    name: string;
    mime: string;
    size: number;
    content_base64?: string;
    source_message_seq?: number;
    eml_message_seq?: number;
}
/** 작성 모드 */
export type ComposeMode = "new" | "reply" | "replyAll" | "forward" | "draft";
/** 작성 폼 */
export interface ComposeForm {
    seq: number;
    mode: ComposeMode;
    mail_account_seq: number;
    to: string;
    cc: string;
    bcc: string;
    subject: string;
    body_html: string;
    attachments: ComposeAttachment[];
    in_reply_to: string;
    references: string[];
    showCcBcc: boolean;
    scheduled: boolean;
    send_at: string;
    read_receipt: boolean;
    secure: boolean;
    secure_password: string;
    secure_hint: string;
    /**
     * 본문 아래 서명 칸(config.signatureBelowEditor, 0.3.153) — signature_place 가 비면 쓰지 않는다(서명은 본문 안에 그대로).
     * "end" = 본문 끝에, "before_quote" = 답장 · 전달의 인용문 앞에 다시 넣는다.
     */
    signature_html: string;
    signature_place: "" | "end" | "before_quote";
}
/** 발송/임시저장 요청 본문 */
export interface ComposeRequest {
    mail_account_seq: number;
    seq?: number;
    to: string[];
    cc: string[];
    bcc: string[];
    subject: string;
    body_html: string;
    attachments: {
        uuid?: string;
        name: string;
        mime: string;
        content_base64?: string;
        source_message_seq?: number;
        eml_message_seq?: number;
    }[];
    in_reply_to?: string | null;
    references?: string[];
    send_at?: string | null;
    read_receipt?: boolean;
    secure?: {
        password: string;
        hint?: string;
    } | null;
}
/** 계정 저장 요청 본문(폼에서 변환) */
/** 기업메일 사서함 프로필 수정 요청 — 서버가 이 세 필드만 받는다(주소·서버 설정은 팀 관리 › 기업메일). */
export interface MailHostedProfileRequest {
    name: string;
    signature: string;
    is_default: boolean;
    share_visibility?: MailShareVisibility;
    share_members?: number[];
    share_units?: number[];
}
export type MailAccountRequest = Omit<MailAccountForm, "seq" | "has_incoming_password" | "has_smtp_password" | "incoming_port" | "smtp_port" | "is_shared" | "team_seq" | "share_visibility" | "share_members" | "share_units"> & {
    share_visibility?: MailShareVisibility;
    share_members?: number[];
    share_units?: number[];
    scope: MailAccountScope;
    team_seq?: number;
    seq?: number;
    incoming_port?: number;
    smtp_port?: number;
};
/** 주소록 연락처 */
export interface MailContact {
    seq: number;
    account_seq: number;
    scope: "personal" | "shared";
    name: string;
    email: string;
    organization: string;
    phone: string;
    memo: string;
    is_favorite: boolean;
    source?: string;
    label_seqs?: number[];
    created_time?: string;
    updated_time?: string;
    can_manage?: boolean;
}
/** 연락처 등록/수정 요청 */
export type MailContactRequest = Partial<Pick<MailContact, "name" | "email" | "organization" | "phone" | "memo" | "is_favorite" | "scope" | "label_seqs">> & {
    source?: "mail";
};
/** 연락처 폼 */
export interface MailContactForm {
    seq: number;
    name: string;
    email: string;
    organization: string;
    phone: string;
    memo: string;
    is_favorite: boolean;
    is_shared: boolean;
    can_manage: boolean;
    label_seqs: number[];
}
/** 사용자 메일함 */
export interface MailUserFolder {
    seq: number;
    account_seq: number;
    scope: "personal" | "shared";
    team_seq?: number;
    team_name?: string;
    kind?: string;
    in_sidebar?: boolean;
    name: string;
    sort_order: number;
    icon: string;
    color: string;
    can_manage?: boolean;
    message_count?: number;
    total_size?: number;
    unread_count?: number;
}
/** 규칙 조건 */
export interface MailRuleCondition {
    field: "from" | "to" | "subject" | "body";
    op: "contains" | "not_contains" | "equals" | "starts" | "ends";
    value: string;
}
/** 규칙 동작 */
export interface MailRuleActions {
    move_to?: "inbox" | "spam" | "trash" | "custom";
    mail_folder_seq?: number;
    mark_read?: boolean;
    star?: boolean;
    label_seqs?: number[];
}
/** 규칙 */
export interface MailRule {
    seq: number;
    account_seq: number;
    mail_account_seq?: number;
    can_manage?: boolean;
    name: string;
    enabled: boolean;
    sort_order: number;
    match: "all" | "any";
    stop_processing: boolean;
    conditions: MailRuleCondition[];
    actions: MailRuleActions;
}
/** 규칙 요청 */
export type MailRuleRequest = Partial<Pick<MailRule, "mail_account_seq" | "name" | "enabled" | "sort_order" | "match" | "stop_processing" | "conditions" | "actions">>;
/** 규칙 폼 */
export interface MailRuleForm {
    seq: number;
    mail_account_seq: number;
    name: string;
    enabled: boolean;
    match: "all" | "any";
    stop_processing: boolean;
    conditions: MailRuleCondition[];
    move_to: "" | "inbox" | "spam" | "trash" | "custom";
    mail_folder_seq: number;
    mark_read: boolean;
    star: boolean;
    label_seqs: number[];
}
/** 규칙 폼 미리 채움(우클릭 "규칙 만들기") — hints 는 저장되지 않고 보낸 사람 값 후보(주소/이름)로만 쓴다 */
export type MailRuleFormPrefill = Partial<MailRuleForm> & {
    hints?: {
        from_address?: string;
        from_name?: string;
        subject?: string;
        to?: string;
    };
};
/** 이동 대상 */
export type MailMoveTarget = {
    folder: "inbox" | "spam" | "trash";
} | {
    folder: "custom";
    mail_folder_seq: number;
};
/** 이동 메뉴 선택지 1건(우클릭 "이동 ▸"·상세 ⋮ "이동 ▸" 공용) */
export interface MailMoveTargetOption {
    key: string;
    label: string;
    target: MailMoveTarget;
    folder?: MailUserFolder;
}
