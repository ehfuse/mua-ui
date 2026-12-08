import { intlTag, t } from "../../i18n";
/**
 * 메일 상세 패널 — 헤더(제목/주소/일시) · 액션(답장/전체답장/전달/휴지통/복원/삭제) · 첨부 · 본문.
 */

import { useCallback, useContext, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { DetailToolbarSlotContext } from "../../internal/detailToolbarSlot";
import { MobileListLoadingSpinner } from "../../internal/mobileParts";
import {
    Box,
    Button,
    ButtonBase,
    Chip,
    CircularProgress,
    Divider,
    IconButton,
    Link,
    ListItemIcon,
    ListItemText,
    Menu,
    MenuItem,
    Stack,
    Typography,
} from "@mui/material";
import { Tooltip } from "../../internal/Tooltip";
import CloseIcon from "@mui/icons-material/Close";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import TranslateIcon from "@mui/icons-material/Translate";
import DriveFileMoveOutlinedIcon from "@mui/icons-material/DriveFileMoveOutlined";
import RuleOutlinedIcon from "@mui/icons-material/RuleOutlined";
import CodeOutlinedIcon from "@mui/icons-material/CodeOutlined";
import { MailSourceDialog } from "../dialogs/MailSourceDialog";
import InboxOutlinedIcon from "@mui/icons-material/InboxOutlined";
import ArrowRightIcon from "@mui/icons-material/ArrowRight";
import { FolderIcon } from "../../internal/FolderIcon";
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import CheckIcon from "@mui/icons-material/Check";
import DownloadIcon from "@mui/icons-material/Download";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import PersonAddAlt1OutlinedIcon from "@mui/icons-material/PersonAddAlt1Outlined";
import { ForwardArrowIcon, ReplyAllArrowIcon, ReplyArrowIcon } from "./MailActionIcons";
import { MailHistoryTable } from "./MailHistoryTable";
import HistoryIcon from "@mui/icons-material/History";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import { FileTypeIcon } from "../../internal/FileTypeIcon";
import { ConfirmActionPopper } from "@ehfuse/mui-confirm-action";
import RestoreFromTrashOutlinedIcon from "@mui/icons-material/RestoreFromTrashOutlined";
import { StarRoundedIcon, TrashIcon } from "../../internal/icons";
import MarkEmailUnreadOutlinedIcon from "@mui/icons-material/MarkEmailUnreadOutlined";
import ReportGmailerrorredOutlinedIcon from "@mui/icons-material/ReportGmailerrorredOutlined";
import { ErrorAlert, SuccessAlert } from "@ehfuse/alerts";
import { useMuaConfig, useMuaSaveBlob } from "../../MuaProvider";
import { mailApi, unwrap } from "../../apis/mailApi";
import type {
    MailAttachment,
    MailMessageDetail,
    MailMoveTarget,
    MailMoveTargetOption,
    MailTranslation,
    MailReceipt,
    MailLabel,
    MailThreadEntry,
    MailState,
    MailAccount,
    MailAddress,
} from "../../models/types";
import { formatAddressLabel, formatAddressList, formatBytes, formatMailFullDate, formatMailListDate, approvalStateLabel, sendStateColor, sendStateLabel } from "../../utils/format";
import { MailBodyFrame } from "./MailBodyFrame";
import { useGlobalFormaState } from "@ehfuse/forma";
import { MAIL_STATE_ID } from "../../controllers/mailController";
import { defaultMailState } from "../../models/defaults";
import { MailLabelChips, labelColor } from "./MailLabels";
import LabelIcon from "@mui/icons-material/Label";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import LabelOutlinedIcon from "@mui/icons-material/LabelOutlined";

interface MessageDetailPanelProps {
    detail: MailMessageDetail | null; // 상세
    loading: boolean; // 로딩
    onClose: () => void; // 닫기
    hideClose?: boolean; // 닫기(X)를 숨긴다 — 창 틀에 닫기가 있는 메일 창(0.4.80)
    onReply: (mode: "reply" | "replyAll" | "forward") => void; // 답장/전달
    onEditDraft: () => void; // 임시보관 이어쓰기
    onComposeTo: (address: string) => void; // 보낸 사람 클릭 → 그 사람("이름 <주소>")에게 새 메일 작성
    onAddContact?: (address: string, name: string) => void; // 보낸 사람을 주소록에 추가
    trustedSender?: boolean; // 보낸 사람이 주소록에 있음 — 외부 이미지를 차단하지 않고 바로 보여준다
    onToggleStar: () => void; // 중요 토글
    onMarkUnread: () => void; // 읽지 않음으로
    onTrash: () => void; // 휴지통
    onSpam: () => void; // 스팸함으로
    onRestore: () => void; // 복원(휴지통/스팸함 → 이전 폴더)
    onDeleteForever: () => void; // 영구 삭제
    moveTargets?: MailMoveTargetOption[]; // ⋮ "이동 ▸" 대상(메일함/받은편지함/스팸함/휴지통 — 우클릭 메뉴와 같다)
    onMove?: (target: MailMoveTarget) => void; // 이동 실행
    onCreateRule?: () => void; // 이 메일을 힌트로 규칙 만들기
    // 번역본 보기 상태가 바뀔 때(번역 완료/원문 보기) — 목록 행 제목을 번역 제목으로 바꾸거나 되돌린다.
    onTranslationShownChange?: (shown: boolean, translatedSubject: string | null) => void;
    /**
     * 모바일 mfd 상세 다이얼로그 본문으로 쓰일 때 true — 닫기 X 를 숨기고(제목바 ← 가 닫는다),
     * 자체 세로 스크롤러 대신 내용 높이만큼 늘어나 다이얼로그 스크롤에 맡긴다.
     */
    embedded?: boolean;
    /** 이 메일이 든 대화(2026-10-20) — 두 통 이상이면 제목 아래에 띠로 보이고, 누르면 그 메일로 바꾼다. */
    thread?: MailThreadEntry[];
    onSelectThreadMessage?: (seq: number) => void;
    /** 내 라벨 — 주면 단추줄에 라벨 단추가 생기고 제목 아래에 단 라벨이 칩으로 보인다(라벨을 켠 앱만, 2026-10-16). */
    labels?: MailLabel[];
    /** 라벨 단추 — 누른 단추 아래 좌표를 넘긴다(메뉴는 목록 화면이 띄운다: 달기·떼기·새 라벨·관리가 목록과 같은 메뉴다). */
    onOpenLabelMenu?: (position: { top: number; left: number }) => void;
    /** 새 창으로 열기(0.4.12) — 주면 닫기 X 왼쪽에 아이콘이 생긴다(넓은 화면 상세만). */
    onOpenWindow?: () => void;
}

/** "YYYY-MM-DD HH:mm:ss"(한국 시간) → "10월 11일 12:16" */
function formatOpenTime(value: string): string {
    const m = /^\d{4}-(\d{2})-(\d{2}) (\d{2}:\d{2})/.exec(value);
    // 월 · 일은 화면 언어의 Intl 꼴(한국어 "10월 11일") + 시각
    return m ? `${new Intl.DateTimeFormat(intlTag(), { month: "short", day: "numeric" }).format(new Date(2000, Number(m[1]) - 1, Number(m[2])))} ${m[3]}` : value;
}

/** 받는 사람 한 명의 수신확인 한 줄 — 주소 뒤에 읽은 때(또는 읽지 않음 · 발송 실패). */
function ReceiptLine({ receipt }: { receipt: MailReceipt }) {
    const failed = receipt.status === "failed";
    const opened = receipt.open_count > 0;
    return (
        <Typography sx={{ fontSize: "15px", lineHeight: "26px", wordBreak: "break-all" }}>
            {receipt.recipient}{" "}
            <Box component="span" sx={{ color: failed ? "#dc2626" : opened ? "#2563eb" : "#475569", whiteSpace: "nowrap" }}>
                {failed
                    ? t("sendFailed")
                    : opened
                      ? receipt.open_count > 1
                        ? t("readAtTimes", { time: formatOpenTime(receipt.first_open_at), count: receipt.open_count })
                        : t("readAt", { time: formatOpenTime(receipt.first_open_at) })
                      : t("notRead")}
            </Box>
        </Typography>
    );
}

/** 답장을 받지 않는 발신 전용 주소인지(noreply / no-reply / do-not-reply / donotreply). */
function isNoReplyAddress(address: string): boolean {
    return /no[-_.]?reply|do[-_.]?not[-_.]?reply/i.test(address);
}

/**
 * 첨부 칩 — 누르면 앱이 미리 보기(파일 뷰어)를 주고 그 뷰어가 여는 꼴이면 뷰어로, 아니면 바로 내려받는다.
 * 끝의 내려받기 아이콘은 늘 바로 내려받는다(0.4.40, 2026-11-02 사용자 지시 — "미리보기 지원하지 않는 파일은 바로 다운로드 · 끝에 다운로드 아이콘").
 */
function AttachmentChip({ messageSeq, attachment }: { messageSeq: number; attachment: MailAttachment }) {
    const [downloading, setDownloading] = useState(false);
    const saveBlob = useMuaSaveBlob();
    // 앱의 파일 뷰어(0.3.170, 2026-10-19 사용자 지적 "PDF 인데도 뷰어로 안 열리고 바로 다운로드") — 받은 뒤 뷰어로 연다
    const { previewAttachment, canPreviewAttachment } = useMuaConfig();
    const open = useCallback(
        async (mode: "auto" | "download") => {
            setDownloading(true);
            try {
                const bytes = await mailApi.downloadAttachment(messageSeq, attachment.uuid);
                const blob = new Blob([bytes], { type: attachment.mime || "application/octet-stream" });
                const previewable =
                    mode === "auto" &&
                    previewAttachment &&
                    (canPreviewAttachment ? canPreviewAttachment({ name: attachment.name, mime: attachment.mime || "" }) : true);
                if (previewable && previewAttachment) {
                    previewAttachment({ name: attachment.name, mime: attachment.mime || "", size: attachment.size, blob });
                    return;
                }
                await saveBlob(blob, attachment.name);
            } catch (error) {
                ErrorAlert({ message: error instanceof Error ? error.message : t("attachmentDownloadFailed") });
            } finally {
                setDownloading(false);
            }
        },
        [messageSeq, attachment, saveBlob, previewAttachment, canPreviewAttachment]
    );
    return (
        <Chip
            icon={
                downloading ? (
                    <CircularProgress size={14} />
                ) : (
                    <FileTypeIcon name={attachment.name} mime={attachment.mime} size={20} />
                )
            }
            label={`${attachment.name} (${formatBytes(attachment.size)})`}
            variant="outlined"
            onClick={() => void open("auto")}
            // 끝의 내려받기 아이콘 — MUI 칩의 지우기 자리(onDelete)를 빌린다. 칩 누르기(미리 보기)와 따로 받는다.
            onDelete={() => void open("download")}
            deleteIcon={
                <Tooltip title={t("downloadAttachment")}>
                    <DownloadIcon aria-label={t("downloadAttachment")} />
                </Tooltip>
            }
            disabled={downloading}
            // 최대 폭은 줄 폭까지(100%) — 360px 로 박혀 있어 폰(남는 폭 약 343px)에서 긴 파일명이 화면을 밀어냈다(0.3.170). 넘치면 말줄임
            sx={{
                fontSize: "13.5px",
                color: "#111",
                maxWidth: "min(360px, 100%)",
                pl: 0.75,
                "& .MuiChip-icon": { ml: 0.5 },
                "& .MuiChip-deleteIcon": { fontSize: 20, color: "text.secondary", mr: 0.75, "&:hover": { color: "primary.main" } },
            }}
        />
    );
}

/**
 * 첨부 머리줄(2026-11-03 사용자 지시 "전체 내려받기를 칩으로 하면 파일과 헷갈린다") — 칩 줄 위에 "첨부 3개 (18.0 MB) · 전체 내려받기(ZIP)".
 * 전체 내려받기는 테두리 · 아이콘 없는 글자 단추다(파일 칩과 다른 모양). 첨부가 둘 이상일 때만 단추를 둔다. 서버가 묶은 zip 하나를 받는다.
 */
function AttachmentsHeader({ messageSeq, subject, attachments }: { messageSeq: number; subject: string; attachments: MailAttachment[] }) {
    const [downloading, setDownloading] = useState(false);
    const saveBlob = useMuaSaveBlob();
    const total = attachments.reduce((sum, att) => sum + (Number(att.size) || 0), 0);
    const download = async () => {
        setDownloading(true);
        try {
            const bytes = await mailApi.downloadAllAttachments(messageSeq);
            const name = `${(subject.trim() || "attachments").replace(/[\\/:*?"<>|]/g, "_").slice(0, 100)}.zip`;
            await saveBlob(new Blob([bytes], { type: "application/zip" }), name);
        } catch (error) {
            ErrorAlert({ message: error instanceof Error ? error.message : t("attachmentDownloadFailed") });
        } finally {
            setDownloading(false);
        }
    };
    return (
        // 속성 줄 "첨부" 의 값 첫 줄(2026-11-03 사용자 지시 "정리") — 개수 · 크기 · 전체 내려받기. 칩은 이 아래.
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, fontSize: "15px", lineHeight: "26px", color: "#475569", flexWrap: "wrap" }}>
            <span>{t("attachmentsCountSize", { count: attachments.length, size: formatBytes(total) })}</span>
            {attachments.length > 1 ? (
                <>
                    <Box component="span" sx={{ color: "#cbd5e1" }}>
                        |
                    </Box>
                    <ButtonBase
                        onClick={() => void download()}
                        disabled={downloading}
                        sx={{
                            fontSize: "15px",
                            fontWeight: 600,
                            color: downloading ? "text.disabled" : "primary.main",
                            borderRadius: 0.5,
                            "&:hover": { textDecoration: "underline" },
                        }}
                    >
                        {downloading ? t("downloadingAll") : t("downloadAllAttachments")}
                    </ButtonBase>
                </>
            ) : null}
        </Box>
    );
}

/** 메시지별 AI 번역 캐시(세션 메모리) — 같은 메일을 다시 열어도 LLM 을 또 부르지 않는다. */
const translationCache = new Map<number, MailTranslation>();


/**
 * 본문이 주로 한국어인지 — 태그·data: 주소를 걷어낸 앞부분 4천 자에서 한글 음절이 영문 글자 이상이면 한국어로 본다.
 * 한국어 메일에도 영문 제품명·주소가 섞이므로 "영문이 하나라도 있으면" 이 아니라 수를 견준다.
 */
function isMostlyKorean(raw: string): boolean {
    const text = raw
        .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
        .replace(/data:[^"')\s]+/gi, "")
        .replace(/<[^>]+>/g, " ")
        .replace(/https?:\/\/\S+/gi, "")
        // 메일 주소 · HTML 문자 이름(&nbsp; 등)은 말이 아니다 — 세면 한글 메일이 영문으로 잡혔다(2026-11-03).
        .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, " ")
        .replace(/&[a-z]+;|&#\d+;/gi, " ")
        .slice(0, 4000);
    const hangul = (text.match(/[\uac00-\ud7a3]/g) ?? []).length;
    const latin = (text.match(/[A-Za-z]/g) ?? []).length;
    // 한글 한 글자는 한 음절이라 영문 글자 셋쯤에 맞먹는다 — 글자 수를 그대로 견주면 "NHN KCP" · 서명 영문이 많은 한글 메일에 번역 단추가 떴다
    // (2026-11-03 사용자 지적, KCP 메일 11통). 받은 영문 메일 29통으로 견줘 판정이 바뀐 것은 없었다.
    return hangul > 0 && hangul * 3 >= latin;
}

/** 상세 패널 컴포넌트 */
/** ⋮ 메뉴 줄 모양 — 목록 우클릭 메뉴(internal/ContextMenu)와 같은 글자 15px · 아이콘 20px · 위아래 8px. */
const MENU_COMPACT_SX = {
    "& .MuiMenuItem-root": { minHeight: 0, py: 1, px: 2 },
    "& .MuiListItemText-primary": { fontSize: 15 },
    "& .MuiListItemIcon-root": { minWidth: 30 },
    "& .MuiListItemIcon-root .MuiSvgIcon-root": { fontSize: 20 },
} as const;

export function MessageDetailPanel(props: MessageDetailPanelProps) {
    const {
        detail,
        loading,
        onClose,
        hideClose,
        onReply,
        onEditDraft,
        onComposeTo,
        onAddContact,
        trustedSender = false,
        onToggleStar,
        onMarkUnread,
        onTrash,
        onSpam,
        onRestore,
        onDeleteForever,
        moveTargets = [],
        onMove,
        onCreateRule,
        onTranslationShownChange,
        embedded = false,
        thread = [],
        onSelectThreadMessage,
        labels,
        onOpenLabelMenu,
        onOpenWindow,
    } = props;
    // 다시 보내기를 누르면 서버가 답하는 대로 "보내는 중" 으로 바꿔 그린다 — 목록은 실시간 알림으로 따로 갱신된다.
    const [resentSeq, setResentSeq] = useState(0);
    const sendState = detail && resentSeq === detail.seq ? "sending" : (detail?.send_state ?? "");
    const handleResend = async () => {
        if (!detail) return;
        try {
            unwrap(await mailApi.resend(detail.seq), t("resendFailed"));
            setResentSeq(detail.seq);
        } catch (error) {
            ErrorAlert({ message: error instanceof Error ? error.message : t("resendFailed") });
        }
    };
    const [allowRemoteImages, setAllowRemoteImages] = useState(false);
    // 이 사람과 주고받은 메일(2026-11-03 사용자 지시) — 상대 주소(받은 메일은 보낸 사람, 보낸 메일은 첫 받는 사람)로 받은 · 보낸 메일을 모아 숫자를 보이고, 누르면 표로 편다.
    const counterpart = String(
        (detail?.folder === "sent" || detail?.folder === "draft" ? detail?.to?.[0]?.address : detail?.from?.address) ?? ""
    ).trim();
    const [history, setHistory] = useState<{ address: string; items: MailThreadEntry[]; total: number } | null>(null);
    const [historyOpen, setHistoryOpen] = useState(false);
    // 메일 계정 목록(메일 화면이 채운 전역 상태) — 숨은참조로 받은 메일에 "어느 내 주소로 받았는지" 를 적는다.
    const mailState = useGlobalFormaState<MailState>({ stateId: MAIL_STATE_ID, initialValues: defaultMailState, autoCleanup: false });
    const mailAccounts = (mailState.useValue("accounts") as MailAccount[] | undefined) ?? [];
    useEffect(() => {
        if (!counterpart) {
            setHistory(null);
            return;
        }
        // 같은 상대의 다른 메일로 옮겨 가면 펼친 채로 둔다 — 표에서 줄을 눌러 옮겨 다니는 흐름이라.
        if (history?.address !== counterpart) setHistoryOpen(false);
        let alive = true;
        mailApi
            .getCorrespondence(counterpart)
            .then((res) => {
                if (!alive) return;
                const data = (res as { ok?: boolean; data?: { items?: MailThreadEntry[]; total?: number } })?.data;
                setHistory({ address: counterpart, items: data?.items ?? [], total: Number(data?.total ?? 0) || 0 });
            })
            .catch(() => alive && setHistory(null));
        return () => {
            alive = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [counterpart, detail?.seq]);
    const toolbarSlot = useContext(DetailToolbarSlotContext);
    // 소비처가 머리줄에 더하는 단추(0.4.119 — config.renderDetailActions).
    const { renderDetailActions } = useMuaConfig();
    // 스팸 신고/삭제/영구 삭제/수신 거부 확인 팝퍼(앵커 = 누른 단추). 수신 거부는 주소를 함께 든다(2026-11-03 — 가운데 확인 창에서 옮겼다).
    const [confirm, setConfirm] = useState<{
        anchorEl: HTMLElement | null;
        kind: "spam" | "trash" | "delete" | "block";
        address?: string;
    } | null>(null);
    const askConfirm = (kind: "spam" | "trash" | "delete", anchorEl: HTMLElement | null) =>
        setConfirm({ anchorEl, kind });
    const runConfirmed = () => {
        const kind = confirm?.kind;
        const address = confirm?.address ?? "";
        setConfirm(null);
        if (kind === "block") void blockSender(address);
        else if (kind === "spam") onSpam();
        else if (kind === "trash") onTrash();
        else if (kind === "delete") onDeleteForever();
    };
    // ⋮ 더보기 메뉴
    const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
    const [sourceOpen, setSourceOpen] = useState(false);
    // "이동 ▸" 서브메뉴 앵커(⋮ 메뉴 항목 오른쪽에 붙는다)
    const [moveAnchor, setMoveAnchor] = useState<HTMLElement | null>(null);
    // AI 번역 — 결과(캐시 적재)·진행 중·번역본 표시 여부. 다른 메일로 바뀌면 원문 표시로 돌아간다.
    const [translation, setTranslation] = useState<MailTranslation | null>(null);
    const [translating, setTranslating] = useState(false);
    const [showTranslation, setShowTranslation] = useState(false);
    // 본문 복사 — 잠시 ✓ 로 복사됨을 알린다.
    const [bodyCopied, setBodyCopied] = useState(false);
    /** 본문(평문 우선, 없으면 HTML 태그 제거)을 클립보드에 복사한다. */
    const copyBody = useCallback(() => {
        if (!detail) return;
        const text =
            detail.body_text ||
            detail.body_html
                .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
                .replace(/<br\s*\/?>/gi, "\n")
                .replace(/<\/(p|div|li|tr|h[1-6]|blockquote)>/gi, "\n")
                .replace(/<[^>]+>/g, "")
                .replace(/&nbsp;/g, " ")
                .replace(/\n{3,}/g, "\n\n")
                .trim();
        void navigator.clipboard.writeText(text).then(() => {
            setBodyCopied(true);
            window.setTimeout(() => setBodyCopied(false), 1500);
        });
    }, [detail]);
    const closeMenu = useCallback(() => setMenuAnchor(null), []);
    // 선택 메일이 바뀌면 상세 스크롤을 맨 위로
    const scrollRef = useRef<HTMLDivElement | null>(null);
    const detailSeq = detail?.seq ?? 0;
    // 저장된 번역(서버 blob)이 있으면 그것으로 복원하고, 보기 상태도 저장값을 따른다(새로고침해도 번역본 유지).
    useEffect(() => {
        const stored = detail?.translation ?? null;
        if (stored) translationCache.set(detailSeq, stored);
        setTranslation(stored ?? translationCache.get(detailSeq) ?? null);
        setShowTranslation(Boolean(stored && detail?.translation_shown));
        setTranslating(false);
        // detail 객체 자체가 아니라 메일(seq)이 바뀔 때만 초기화한다.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [detailSeq]);
    const onTranslationShownChangeRef = useRef(onTranslationShownChange);
    onTranslationShownChangeRef.current = onTranslationShownChange;
    /** 번역본/원문 보기 상태를 바꾸고 서버에도 저장한다(실패는 조용히 — 화면 상태가 우선). 목록 제목도 함께 바꾼다. */
    const toggleShowTranslation = useCallback(
        (next: boolean) => {
            setShowTranslation(next);
            if (detailSeq) void mailApi.patchMessage(detailSeq, { translation_shown: next }).catch(() => undefined);
            onTranslationShownChangeRef.current?.(next, next ? (translation?.subject ?? null) : null);
        },
        [detailSeq, translation]
    );
    /** AI 번역 버튼 — 번역본이 있으면 원문/번역 토글, 없으면 서버(Gemini)에 요청한다. */
    const handleTranslate = useCallback(async () => {
        if (!detailSeq || translating) return;
        if (translation) {
            toggleShowTranslation(!showTranslation);
            return;
        }
        setTranslating(true);
        try {
            const res = await mailApi.translateMessage(detailSeq);
            const next = res.data;
            translationCache.set(detailSeq, next);
            setTranslation(next);
            setShowTranslation(true);
            // 목록 제목도 번역 제목으로(서버는 translate 시 translation_shown=true 로 저장한다).
            onTranslationShownChangeRef.current?.(true, next.subject ?? null);
        } catch (err) {
            ErrorAlert(err instanceof Error ? err.message : t("translateFailed"));
        } finally {
            setTranslating(false);
        }
    }, [detailSeq, translating, translation, showTranslation, toggleShowTranslation]);
    // 본문을 내리면 붙박이 머리 아래 그림자(2026-12-08 사용자 지시 "스크롤되면 상단 고정 영역 아래 엘리베이션") — 맨 위에서는 선만.
    const [scrolled, setScrolled] = useState(false);
    useEffect(() => {
        scrollRef.current?.scrollTo({ top: 0 });
        setScrolled(false);
    }, [detailSeq]);
    // 수신확인을 켜고 보낸 메일이면 받는 사람별 기록을 읽는다 — 메일을 열 때마다 새로 읽어 그사이 열어 본 것이 보인다.
    const hasReceipts = Boolean(detail?.read_receipt);
    const [receipts, setReceipts] = useState<MailReceipt[]>([]);
    useEffect(() => {
        setReceipts([]);
        if (!detailSeq || !hasReceipts) return;
        let alive = true;
        void mailApi
            .receipts(detailSeq)
            .then((res) => {
                if (alive) setReceipts(res?.data?.items ?? []);
            })
            .catch(() => undefined);
        return () => {
            alive = false;
        };
    }, [detailSeq, hasReceipts]);

    if (loading && !detail) {
        // 폰(embedded — 상세 다이얼로그 안)은 감싼 상자에 높이가 없어 height 100% 가 납작해지고 스피너가 위쪽에 잘려 보였다
        // (2026-11-05 업무함 메일 알림 딥링크). 목록과 같은 화면 가운데 고정 스피너(소비처 loadingSpinner 슬롯)를 쓴다.
        if (embedded) return <MobileListLoadingSpinner />;
        return (
            <Box sx={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <CircularProgress size={28} />
            </Box>
        );
    }
    if (!detail) return null;

    const isTrash = detail.folder === "trash";
    const isSpam = detail.folder === "spam";
    const isDraft = detail.folder === "draft";
    // 이미 한국어인 메일은 번역할 것이 없다 — 번역본을 보는 중("원문 보기")이 아니면 단추를 숨긴다.
    const koreanMail = isMostlyKorean(`${detail.subject ?? ""}\n${detail.body_text || detail.body_html || ""}`);
    const canReplyAll = detail.cc.length > 0;
    const hasRemoteImages = /<img\b[^>]*\ssrc\s*=\s*["'](https?:)?\/\//i.test(detail.body_html || "");
    // 신뢰 발신자(주소록)면 차단 안내 없이 바로 표시한다.
    // 내가 보낸 메일(보낸편지함 · 임시보관 · 예약)도 그렇다(2026-11-01) — 외부 그림을 막는 것은 낯선 발신자의 추적 그림 때문인데,
    // 내 서명 로고(외부 주소)까지 막혀 보낸 메일에서만 로고가 안 보였다.
    const ownOutgoing = detail.folder === "sent" || detail.folder === "draft" || detail.prev_folder === "sent";
    const showRemoteImages = allowRemoteImages || trustedSender || ownOutgoing;
    // 숨은참조 칸(2026-11-10 사용자 지시 "숨은참조로 받았다는 게 보여야지 받는 사람이 아니고").
    // 받은 메일에 받는 사람 · 참조가 모두 없으면 숨은참조(BCC)로 받은 것이다(GitHub 알림처럼 To 헤더 없이 오는 메일) —
    // "받는 사람 -" 대신 이 메일을 받은 내 계정 주소를 숨은참조로 적는다. 내가 보낸 메일은 내가 넣은 숨은참조를 그대로 보인다.
    const blindReceived = !ownOutgoing && detail.to.length === 0 && detail.cc.length === 0;
    const myAccount = mailAccounts.find((account) => account.seq === detail.mail_account_seq);
    const bccShown: MailAddress[] = ownOutgoing
        ? detail.bcc
        : blindReceived
          ? [myAccount ? { name: "", address: myAccount.email } : { name: "", address: t("me") }]
          : [];
    const hasAttachments = detail.attachments.length > 0;
    // 주고받은 메일에서 이미 위에 보이는 메일은 뺀다(2026-11-03 사용자 지시) — 같은 대화 표가 있으면 그 메일들, 없으면 지금 보는 메일.
    const shownAbove = new Set(thread.length > 1 ? thread.map((item) => item.seq) : [detail.seq]);
    const historyItems = history ? history.items.filter((item) => !shownAbove.has(item.seq)) : [];
    // 숫자도 뺀 만큼 — 서버 total 은 위 메일까지 센 값이다(받은 목록에 든 것만 뺄 수 있다).
    const historyCount = history ? Math.max(0, history.total - (history.items.length - historyItems.length)) : 0;

    // 모바일 상세 창이 제목바 밑에 자리를 줬으면 아이콘 줄을 거기 그린다 — 내려도 늘 보인다(detailToolbarSlot 참고)
    /**
     * 수신 거부(2026-11-03 사용자 지시) — 메일 규칙 "보낸 사람이 이 주소면 → 스팸함(뒤 규칙 중단)" 을 맨 앞에 만들고, 이미 받은 그 사람 메일에도 바로 적용한다.
     * 규칙 화면에 그대로 남아 거기서 풀 수 있다. 확인은 누른 단추 옆 팝퍼(askBlock → runConfirmed)로 받는다 — 스팸 신고 · 삭제와 같은 방식.
     */
    const askBlock = (address: string, anchorEl: HTMLElement | null) => setConfirm({ anchorEl, kind: "block", address });
    const blockSender = async (address: string) => {
                try {
                    const created = unwrap(
                        await mailApi.createRule({
                            name: t("blockSenderRuleName", { address }),
                            enabled: true,
                            sort_order: 0,
                            match: "all",
                            stop_processing: true,
                            conditions: [{ field: "from", op: "equals", value: address }],
                            actions: { move_to: "spam" },
                        }),
                        t("blockSenderFailed")
                    );
                    if (created?.seq) await mailApi.applyRules(created.seq).catch(() => undefined);
                    SuccessAlert({ message: t("blockSenderDone", { address }) });
                } catch (error) {
                    ErrorAlert({ message: error instanceof Error ? error.message : t("blockSenderFailed") });
                }
    };

    const placeToolbar = (node: ReactNode) => (embedded && toolbarSlot ? createPortal(node, toolbarSlot) : node);

    return (
        <Box
            sx={{
                height: embedded ? "auto" : "100%",
                display: "flex",
                flexDirection: "column",
                minHeight: 0,
                // 분할 패널 폭을 넘지 않는다(0.4.26) — 대화 띠의 긴 미리보기 글이 상세 폭을 넓혀 머리줄 오른쪽 끝(X)이 화면 밖으로 밀렸다(2026-10-30 사용자 지적).
                minWidth: 0,
                width: "100%",
                bgcolor: "#fff",
                // 목록 래퍼의 userSelect:none(행 드래그 선택 방지)을 상세에서는 풀어 제목/본문을 복사할 수 있게
                userSelect: "text",
            }}
        >
            {/* 액션 바 */}
            {placeToolbar(<Stack
                direction="row"
                alignItems="center"
                spacing={1}
                sx={{
                    px: 1.5,
                    py: 1,
                    borderBottom: "1px solid #e2e8f0",
                    flexWrap: "wrap",
                    rowGap: 0.5,
                    // 아이콘 단추를 업무 상세 머리줄(@ehfuse/taskbox TaskDetailHeader)과 같게(2026-10-28 사용자 지시 "너무 투박하다 · 통일") —
                    // 단추 36px(여백 8) · 아이콘 20px · 회색 #6b7280, 올리면 진하게. 라벨 단추처럼 아이콘에 색을 따로 준 것은 그 색을 지킨다.
                    "& .MuiIconButton-root": { p: 1, color: "#6b7280", "&:hover": { color: "#37352f" } },
                    // 닫기 X 만 기본 크기 — 업무 상세 머리줄도 X 는 다른 아이콘보다 크다.
                    "& .MuiIconButton-root:not(.mua-detail-close) .MuiSvgIcon-root": { fontSize: 20 },
                }}
            >
                {/* 모바일(embedded)은 아이콘 줄을 통째로 오른쪽에 붙인다(2026-10-12 사용자 지시) — 앞에 빈 칸을 두어 민다.
                    전에는 ⋮ 만 오른쪽 끝이고 나머지는 왼쪽이라, 한 손으로 쥔 폰에서 자주 누르는 답장·삭제가 엄지에서 멀었다.
                    데스크톱은 아이콘 줄이 왼쪽에서 이어지고 닫기 X 만 오른쪽이다. */}
                {embedded ? <Box sx={{ flex: 1 }} /> : null}
                {isDraft ? (
                    // 결재에 실려 잠긴 메일은 결재가 끝날 때까지 고치지 못한다(서버도 막는다) — 쓰기 창을 열었다가 저장에서 막히지 않게 단추를 끈다.
                    <Button size="small" variant="contained" onClick={onEditDraft} disabled={detail.approval_state === "approving"} sx={{ fontSize: "13.5px" }}>
                        {t("continueDraft")}
                    </Button>
                ) : (
                    <>
                        <Tooltip title={t("reply")} arrow>
                            <IconButton size="small" onClick={() => onReply("reply")}>
                                <ReplyArrowIcon />
                            </IconButton>
                        </Tooltip>
                        {/* 전체 답장 — 참조가 있을 때만 보인다(없으면 답장과 같다) */}
                        {canReplyAll ? (
                            <Tooltip title={t("replyAll")} arrow>
                                <IconButton size="small" onClick={() => onReply("replyAll")}>
                                    <ReplyAllArrowIcon />
                                </IconButton>
                            </Tooltip>
                        ) : null}
                        <Tooltip title={t("forward")} arrow>
                            <IconButton size="small" onClick={() => onReply("forward")}>
                                <ForwardArrowIcon />
                            </IconButton>
                        </Tooltip>
                    </>
                )}
                {/* 읽지 않음 / 스팸 신고는 툴바에도 아이콘으로 노출(받은편지함), 스팸함에서는 "스팸 아님" */}
                {detail.folder === "inbox" ? (
                    <Tooltip title={t("markUnread")} arrow>
                        <IconButton size="small" onClick={onMarkUnread}>
                            <MarkEmailUnreadOutlinedIcon />
                        </IconButton>
                    </Tooltip>
                ) : null}
                {isSpam ? (
                    <Tooltip title={t("notSpamToInbox")} arrow>
                        <Button size="small" onClick={onRestore} sx={{ fontSize: "13.5px" }}>
                            {t("notSpam")}
                        </Button>
                    </Tooltip>
                ) : detail.folder === "inbox" ? (
                    <Tooltip title={t("reportSpam")} arrow>
                        <IconButton size="small" onClick={(e) => askConfirm("spam", e.currentTarget)}>
                            <ReportGmailerrorredOutlinedIcon />
                        </IconButton>
                    </Tooltip>
                ) : null}
                {/* 라벨 — 단 라벨이 있으면 첫 라벨 색으로 채운다(목록 행의 라벨 단추와 같은 모양). */}
                {labels && onOpenLabelMenu && !isDraft ? (
                    <Tooltip title={t("label")} arrow>
                        <IconButton
                            size="small"
                            aria-label={t("label")}
                            onClick={(e) => {
                                const rect = e.currentTarget.getBoundingClientRect();
                                onOpenLabelMenu({ top: rect.bottom, left: rect.left });
                            }}
                        >
                            {(() => {
                                const first = labels.find((label) => detail.label_seqs?.includes(label.seq));
                                return first ? <LabelIcon sx={{ color: labelColor(first) }} /> : <LabelOutlinedIcon />;
                            })()}
                        </IconButton>
                    </Tooltip>
                ) : null}
                {/* 삭제(휴지통으로) — 휴지통에서는 복원/영구 삭제 */}
                {isTrash ? (
                    <>
                        <Tooltip title={t("restore")} arrow>
                            <IconButton size="small" onClick={onRestore}>
                                <RestoreFromTrashOutlinedIcon />
                            </IconButton>
                        </Tooltip>
                        <Tooltip title={t("deleteForever")} arrow>
                            <IconButton size="small" onClick={(e) => askConfirm("delete", e.currentTarget)}>
                                <TrashIcon />
                            </IconButton>
                        </Tooltip>
                    </>
                ) : (
                    <Tooltip title={t("delete")} arrow>
                        <IconButton size="small" onClick={(e) => askConfirm("trash", e.currentTarget)}>
                            <TrashIcon />
                        </IconButton>
                    </Tooltip>
                )}
                {/* ⋮ 더보기 — 삭제/읽지않음/스팸 등 전체 메뉴 */}
                <Tooltip title={t("more")} arrow>
                    <IconButton size="small" onClick={(e) => setMenuAnchor(e.currentTarget)} aria-label={t("more")}>
                        <MoreVertIcon />
                    </IconButton>
                </Tooltip>
                <Menu
                    anchorEl={menuAnchor}
                    open={Boolean(menuAnchor)}
                    onClose={closeMenu}
                    // 글자 · 아이콘 · 줄 높이는 목록 우클릭 메뉴(ContextMenu)와 같은 값 — MUI 기본(16px · 줄 48)은 커 보였다(2026-10-20 사용자 지적).
                    slotProps={{ paper: { sx: { minWidth: 220, ...MENU_COMPACT_SX } }, transition: { timeout: 0 } }}
                >
                    {!isDraft
                        ? [
                              <MenuItem key="reply" onClick={() => (closeMenu(), onReply("reply"))}>
                                  <ListItemIcon>
                                      <ReplyArrowIcon fontSize="small" />
                                  </ListItemIcon>
                                  <ListItemText primary={t("reply")} />
                              </MenuItem>,
                              ...(canReplyAll
                                  ? [
                                        <MenuItem key="replyAll" onClick={() => (closeMenu(), onReply("replyAll"))}>
                                            <ListItemIcon>
                                                <ReplyAllArrowIcon fontSize="small" />
                                            </ListItemIcon>
                                            <ListItemText primary={t("replyAll")} />
                                        </MenuItem>,
                                    ]
                                  : []),
                              <MenuItem key="forward" onClick={() => (closeMenu(), onReply("forward"))}>
                                  <ListItemIcon>
                                      <ForwardArrowIcon fontSize="small" />
                                  </ListItemIcon>
                                  <ListItemText primary={t("forward")} />
                              </MenuItem>,
                              <Divider key="d1" />,
                          ]
                        : null}
                    {isTrash
                        ? [
                              <MenuItem key="restore" onClick={() => (closeMenu(), onRestore())}>
                                  <ListItemIcon>
                                      <RestoreFromTrashOutlinedIcon fontSize="small" />
                                  </ListItemIcon>
                                  <ListItemText primary={t("restore")} />
                              </MenuItem>,
                              <MenuItem key="forever" onClick={() => (closeMenu(), askConfirm("delete", menuAnchor))}>
                                  <ListItemIcon>
                                      <TrashIcon fontSize="small" />
                                  </ListItemIcon>
                                  <ListItemText primary={t("deleteForever")} />
                              </MenuItem>,
                          ]
                        : [
                              <MenuItem key="trash" onClick={() => (closeMenu(), askConfirm("trash", menuAnchor))}>
                                  <ListItemIcon>
                                      <TrashIcon fontSize="small" />
                                  </ListItemIcon>
                                  <ListItemText primary={t("delete")} />
                              </MenuItem>,
                          ]}
                    {detail.folder === "inbox" ? (
                        <MenuItem onClick={() => (closeMenu(), onMarkUnread())}>
                            <ListItemIcon>
                                <MarkEmailUnreadOutlinedIcon fontSize="small" />
                            </ListItemIcon>
                            <ListItemText primary={t("markUnread")} />
                        </MenuItem>
                    ) : null}
                    {/* 이동 ▸ / 규칙 만들기 — 우클릭 메뉴와 같은 항목(임시보관은 제외) */}
                    {!isDraft
                        ? [
                              <Divider key="d-move" />,
                              ...(moveTargets.length > 0 && onMove
                                  ? [
                                        <MenuItem key="move" onClick={(e) => setMoveAnchor(e.currentTarget)}>
                                            <ListItemIcon>
                                                <DriveFileMoveOutlinedIcon fontSize="small" />
                                            </ListItemIcon>
                                            <ListItemText primary={t("move")} />
                                            <ArrowRightIcon fontSize="small" sx={{ color: "#64748b", ml: 1 }} />
                                        </MenuItem>,
                                    ]
                                  : []),
                              ...(onCreateRule
                                  ? [
                                        <MenuItem key="rule" onClick={() => (closeMenu(), onCreateRule())}>
                                            <ListItemIcon>
                                                <RuleOutlinedIcon fontSize="small" />
                                            </ListItemIcon>
                                            <ListItemText primary={t("createRule")} />
                                        </MenuItem>,
                                    ]
                                  : []),
                              // 원문 보기 — 받은 경로 · 인증 헤더를 확인할 때(2026-10-20).
                              <MenuItem key="source" onClick={() => (closeMenu(), setSourceOpen(true))}>
                                  <ListItemIcon>
                                      <CodeOutlinedIcon fontSize="small" />
                                  </ListItemIcon>
                                  <ListItemText primary={t("showOriginal")} />
                              </MenuItem>,
                          ]
                        : null}
                    {isSpam || detail.folder === "inbox" ? <Divider /> : null}
                    {isSpam ? (
                        <MenuItem onClick={() => (closeMenu(), onRestore())}>
                            <ListItemIcon>
                                <ReportGmailerrorredOutlinedIcon fontSize="small" />
                            </ListItemIcon>
                            <ListItemText primary={t("notSpamToInbox")} />
                        </MenuItem>
                    ) : detail.folder === "inbox" ? (
                        <MenuItem onClick={() => (closeMenu(), askConfirm("spam", menuAnchor))}>
                            <ListItemIcon>
                                <ReportGmailerrorredOutlinedIcon fontSize="small" />
                            </ListItemIcon>
                            <ListItemText primary={t("reportSpam")} />
                        </MenuItem>
                    ) : null}
                </Menu>
                <MailSourceDialog open={sourceOpen} seq={sourceOpen ? detail.seq : 0} onClose={() => setSourceOpen(false)} />
                {/* 이동 ▸ 서브메뉴 — 항목 오른쪽에 붙여 연다. 고르면 두 메뉴를 모두 닫고 이동한다. */}
                <Menu
                    anchorEl={moveAnchor}
                    open={Boolean(moveAnchor)}
                    onClose={() => setMoveAnchor(null)}
                    anchorOrigin={{ vertical: "top", horizontal: "right" }}
                    transformOrigin={{ vertical: "top", horizontal: "left" }}
                    slotProps={{ paper: { sx: { minWidth: 200, ...MENU_COMPACT_SX } }, transition: { timeout: 0 } }}
                >
                    {moveTargets.map((t) => (
                        <MenuItem
                            key={t.key}
                            onClick={() => {
                                setMoveAnchor(null);
                                closeMenu();
                                onMove?.(t.target);
                            }}
                        >
                            <ListItemIcon>
                                {t.target.folder === "custom" ? (
                                    <FolderIcon
                                        icon={t.folder?.icon}
                                        color={t.folder?.color}
                                        shared={t.folder?.scope === "shared"}
                                        fontSize={20}
                                    />
                                ) : t.target.folder === "spam" ? (
                                    <ReportGmailerrorredOutlinedIcon fontSize="small" />
                                ) : t.target.folder === "trash" ? (
                                    <TrashIcon fontSize="small" />
                                ) : (
                                    <InboxOutlinedIcon fontSize="small" />
                                )}
                            </ListItemIcon>
                            <ListItemText primary={t.label} />
                        </MenuItem>
                    ))}
                </Menu>
                {renderDetailActions ? renderDetailActions(detail) : null}
                {embedded ? null : <Box sx={{ flex: 1 }} />}
                {/* 새 창으로 열기(0.4.12) — 메일을 따로 띄워 두고 업무 등 다른 화면을 쓰게. */}
                {embedded || !onOpenWindow ? null : (
                    <Tooltip title={t("openInNewWindow")} arrow>
                        <IconButton size="small" onClick={onOpenWindow} aria-label={t("openInNewWindow")}>
                            <OpenInNewIcon />
                        </IconButton>
                    </Tooltip>
                )}
                {embedded || hideClose ? null : (
                    <Tooltip title={t("closeEsc")} arrow>
                        <IconButton size="small" className="mua-detail-close" aria-label={t("closeEsc")} onClick={onClose}>
                            <CloseIcon />
                        </IconButton>
                    </Tooltip>
                )}
            </Stack>)}
            <ConfirmActionPopper
                open={Boolean(confirm)}
                anchorEl={confirm?.anchorEl ?? null}
                placement="bottom"
                zIndex={1400}
                title={
                    confirm?.kind === "block"
                        ? t("blockSenderAsk")
                        : confirm?.kind === "spam"
                        ? t("reportSpamConfirm")
                        : confirm?.kind === "delete"
                          ? t("deleteForeverAsk")
                          : t("deleteConfirm")
                }
                content={
                    confirm?.kind === "block" ? (
                        <Box component="span" sx={{ whiteSpace: "pre-line" }}>
                            {t("blockSenderConfirm", { address: confirm.address ?? "" })}
                        </Box>
                    ) : undefined
                }
                confirmText={confirm?.kind === "block" ? t("blockSender") : confirm?.kind === "spam" ? t("reportSpam") : confirm?.kind === "delete" ? t("deleteForever") : t("delete")}
                cancelText={t("cancel")}
                onCancel={() => setConfirm(null)}
                onConfirm={runConfirmed}
            />

            <Box
                ref={scrollRef}
                onScroll={embedded ? undefined : (event) => setScrolled(event.currentTarget.scrollTop > 0)}
                sx={embedded ? { minWidth: 0 } : { flex: 1, minHeight: 0, overflow: "auto" }}
            >
                {/* 헤더 */}
                {/* 첨부 칩이나 외부 이미지 차단 박스가 보일 때는 하단 여백을 좌우 여백(16px)과 같게.
                    분할·드로어(자체 스크롤)에서는 머리(제목·보낸 사람·첨부)를 위에 붙여 두고 본문만 스크롤한다(2026-10-16 —
                    긴 메일을 내리면 제목과 보낸 사람이 사라져 무슨 메일인지 잃었다). 모바일(embedded)은 화면이 좁아 머리째 스크롤한다. */}
                <Box
                    sx={{
                        px: 2,
                        pt: 1.5,
                        pb: hasAttachments || (hasRemoteImages && !showRemoteImages) ? 2 : 1,
                        ...(embedded
                            ? {}
                            : {
                                  position: "sticky",
                                  top: 0,
                                  zIndex: 1,
                                  bgcolor: "background.paper",
                                  boxShadow: scrolled ? "0 4px 8px -2px rgba(15, 23, 42, 0.16)" : "none",
                                  transition: "box-shadow 150ms",
                              }),
                        // 머리 아래 구분선은 머리 칸의 테두리로 둔다 — 따로 Divider 로 두면 머리는 붙어 있고 선만 스크롤돼 사라졌다(2026-12-04).
                        borderBottom: 1,
                        borderColor: "divider",
                    }}
                >
                    {/* [별표][제목] — 중요 토글은 제목 왼쪽. 버튼 높이를 제목 첫 줄 높이(27px)와 같게 두고 그 안에서
                        아이콘을 가운데 놓아, 제목이 여러 줄이어도 첫 줄 세로 중앙에 정확히 맞는다(오프셋 계산 불필요). */}
                    <Stack direction="row" alignItems="flex-start" spacing={0.75}>
                        <Tooltip title={detail.is_starred ? t("unstar") : t("star")}>
                            <IconButton
                                onClick={onToggleStar}
                                sx={{ p: 0, width: 27, height: 27, ml: "-2px", flexShrink: 0 }}
                            >
                                <StarRoundedIcon
                                    sx={{
                                        fontSize: 22,
                                        ...(detail.is_starred
                                            ? { color: "#f59e0b", fill: "currentColor" }
                                            : { color: "#64748b" }),
                                    }}
                                />
                            </IconButton>
                        </Tooltip>
                        <Typography
                            sx={{
                                fontSize: "18px",
                                lineHeight: "27px",
                                fontWeight: 700,
                                color: "#111",
                                wordBreak: "break-word",
                                minWidth: 0,
                            }}
                        >
                            {/* 번역본 보기 상태면 제목도 번역 제목으로(원문 보기로 되돌리면 원문 제목). */}
                            {(showTranslation && translation?.subject) || detail.subject || t("noSubject")}
                        </Typography>
                    </Stack>
                    {/* 단 라벨 — 제목 글자 줄에 맞춰(별표 칸 27px + 간격 6px 만큼 들여) 둔다. */}
                    {labels && detail.label_seqs && detail.label_seqs.some((seq) => labels.some((l) => l.seq === seq)) ? (
                        <Box sx={{ mt: 0.75, pl: "31px", display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                            <MailLabelChips seqs={detail.label_seqs} labels={labels} maxWidth={200} />
                        </Box>
                    ) : null}
                    {/* 제목과 속성 묶음 사이 구분선 한 줄(2026-11-03 사용자 지시 "정리") — 머리 영역 끝에서 끝까지. */}
                    <Divider sx={{ mx: -2, mt: 1.5 }} />
                    <Box
                        sx={{
                            mt: 1.5,
                            display: "grid",
                            gridTemplateColumns: "72px 1fr",
                            rowGap: 0.4,
                            columnGap: 1,
                            fontSize: "15px",
                            lineHeight: "26px",
                            color: "#111",
                        }}
                    >
                        <Typography sx={{ fontSize: "15px", lineHeight: "26px", color: "#475569" }}>
                            {t("from")}
                        </Typography>
                        {/* 보낸 사람 — 텍스트(flex 1) + 주소록 추가 아이콘을 별도 칸으로 둔다.
                            인라인으로 끼우면 긴 주소가 줄바꿈될 때 아이콘이 밀리거나 잘려 모바일에서 안 보였다(2026-08-30). */}
                        <Box sx={{ display: "flex", alignItems: "flex-start", columnGap: 0.5, minWidth: 0 }}>
                            <Typography
                                sx={{
                                    flex: 1,
                                    minWidth: 0,
                                    fontSize: "15px",
                                    lineHeight: "26px",
                                    wordBreak: "break-all",
                                }}
                            >
                                {detail.from ? (
                                    // 이름까지 한 링크다(0.4.17) — 누르면 "이름 <주소>" 그대로 받는 사람에 넣고 새 메일을 연다(답장과 같은 꼴).
                                    // 단추(button)가 아니라 글자로 둔다 — 단추 안 글자는 끌어서 고를 수 없어 주소를 복사하지 못했다.
                                    // 끌어서 고른 뒤 손을 뗀 것은 누름으로 치지 않는다(고른 글자가 있으면 새 메일을 열지 않는다).
                                    // noreply 류 발신 전용 주소는 링크 없이 글자로만 둔다.
                                    isNoReplyAddress(detail.from.address) ? (
                                        <span style={{ wordBreak: "break-all" }}>{formatAddressLabel(detail.from)}</span>
                                    ) : (
                                        <Link
                                            component="span"
                                            role="link"
                                            tabIndex={0}
                                            underline="hover"
                                            onClick={() => {
                                                if (window.getSelection()?.toString()) return;
                                                onComposeTo(formatAddressLabel(detail.from));
                                            }}
                                            onKeyDown={(event: KeyboardEvent) => {
                                                if (event.key === "Enter") onComposeTo(formatAddressLabel(detail.from));
                                            }}
                                            sx={{
                                                cursor: "pointer",
                                                userSelect: "text",
                                                fontSize: "15px",
                                                lineHeight: "26px",
                                                verticalAlign: "baseline",
                                                wordBreak: "break-all",
                                            }}
                                        >
                                            {formatAddressLabel(detail.from)}
                                        </Link>
                                    )
                                ) : (
                                    "-"
                                )}
                            </Typography>
                            {/* 주소록 추가 · 수신 거부(2026-11-03 사용자 지정 — 넓은 화면은 "주소 등록 | 수신 거부" 글자 단추, 폰은 아이콘).
                                주소록 추가는 주소록에 없는 보낸 사람에게만. 줄 높이(26px)에 맞춘다.
                                수신 거부도 주소록에 있는 보낸 사람에게는 내지 않는다(2026-11-08 사용자 지적 "이미 주소록에 등록한 주소는 수신 거부 아이콘이 나오면 안 되지") —
                                그래서 주소록에 있으면 이 묶음 전체가 없다(주소록 추가도 이미 없다). */}
                            {detail.from && !embedded && !trustedSender ? (
                                <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, flexShrink: 0, fontSize: "13.5px", lineHeight: "26px" }}>
                                    {onAddContact ? (
                                        <>
                                            <ButtonBase
                                                onClick={() => onAddContact(detail.from!.address, detail.from!.name ?? "")}
                                                sx={{ fontSize: "13.5px", color: "#475569", textDecoration: "underline", textUnderlineOffset: "3px", "&:hover": { color: "#0f172a" } }}
                                            >
                                                {t("addContactShort")}
                                            </ButtonBase>
                                            <Box component="span" sx={{ color: "#cbd5e1" }}>
                                                |
                                            </Box>
                                        </>
                                    ) : null}
                                    <ButtonBase
                                        onClick={(e) => askBlock(detail.from!.address, e.currentTarget)}
                                        sx={{ fontSize: "13.5px", color: "#dc2626", "&:hover": { textDecoration: "underline", textUnderlineOffset: "3px" } }}
                                    >
                                        {t("blockSender")}
                                    </ButtonBase>
                                </Box>
                            ) : null}
                            {detail.from && embedded && !trustedSender ? (
                                <Box component="span" sx={{ display: "inline-flex", flexShrink: 0, mt: "-3px" }}>
                                    {onAddContact ? (
                                        <IconButton
                                            size="small"
                                            aria-label={t("addToContacts")}
                                            onClick={() => onAddContact(detail.from!.address, detail.from!.name ?? "")}
                                            sx={{ p: 0, width: 32, height: 32, color: "#2563eb" }}
                                        >
                                            <PersonAddAlt1OutlinedIcon sx={{ fontSize: 22 }} />
                                        </IconButton>
                                    ) : null}
                                    <IconButton
                                        size="small"
                                        aria-label={t("blockSender")}
                                        onClick={(e) => askBlock(detail.from!.address, e.currentTarget)}
                                        sx={{ p: 0, width: 32, height: 32, color: "#dc2626" }}
                                    >
                                        <BlockOutlinedIcon sx={{ fontSize: 21 }} />
                                    </IconButton>
                                </Box>
                            ) : null}
                        </Box>
                        {detail.to.length > 0 || bccShown.length === 0 ? (
                            <>
                                <Typography sx={{ fontSize: "15px", lineHeight: "26px", color: "#475569" }}>
                                    {t("to")}
                                </Typography>
                                <Typography sx={{ fontSize: "15px", lineHeight: "26px", wordBreak: "break-all" }}>
                                    {formatAddressList(detail.to) || "-"}
                                </Typography>
                            </>
                        ) : null}
                        {detail.cc.length > 0 ? (
                            <>
                                <Typography sx={{ fontSize: "15px", lineHeight: "26px", color: "#475569" }}>
                                    {t("cc")}
                                </Typography>
                                <Typography sx={{ fontSize: "15px", lineHeight: "26px", wordBreak: "break-all" }}>
                                    {formatAddressList(detail.cc)}
                                </Typography>
                            </>
                        ) : null}
                        {bccShown.length > 0 ? (
                            <>
                                <Typography sx={{ fontSize: "15px", lineHeight: "26px", color: "#475569" }}>
                                    {t("bcc")}
                                </Typography>
                                <Typography sx={{ fontSize: "15px", lineHeight: "26px", wordBreak: "break-all" }}>
                                    {formatAddressList(bccShown)}
                                </Typography>
                            </>
                        ) : null}
                        <Typography sx={{ fontSize: "15px", lineHeight: "26px", color: "#475569" }}>{t("date")}</Typography>
                        <Typography sx={{ fontSize: "15px", lineHeight: "26px" }}>
                            {formatMailFullDate(detail.date_time)}
                        </Typography>
                        {detail.send_at ? (
                            <>
                                <Typography sx={{ fontSize: "15px", lineHeight: "26px", color: "#475569" }}>
                                    {t("scheduledSend")}
                                </Typography>
                                <Typography sx={{ fontSize: "15px", lineHeight: "26px" }}>
                                    {formatMailFullDate(detail.send_at)}
                                </Typography>
                            </>
                        ) : null}
                        {sendState === "sending" ? (
                            <>
                                <Typography sx={{ fontSize: "15px", lineHeight: "26px", color: "#475569" }}>{t("sending")}</Typography>
                                <Typography sx={{ fontSize: "15px", lineHeight: "26px", color: sendStateColor(sendState) }}>
                                    {sendStateLabel(sendState)}
                                </Typography>
                            </>
                        ) : null}
                        {/* 결재에 실린 임시보관 메일 — 결재가 끝날 때까지 잠긴다(서버가 고치기 · 보내기를 막는다). */}
                        {detail.approval_state === "approving" ? (
                            <>
                                <Typography sx={{ fontSize: "15px", lineHeight: "26px", color: "#475569" }}>{approvalStateLabel(detail.approval_state)}</Typography>
                                <Typography sx={{ fontSize: "15px", lineHeight: "26px", color: sendStateColor("sending") }}>{t("approvalLockedHint")}</Typography>
                            </>
                        ) : null}
                        {detail.send_error && sendState !== "sending" ? (
                            <>
                                <Typography sx={{ fontSize: "15px", lineHeight: "26px", color: "#475569" }}>
                                    {sendStateLabel(sendState) || approvalStateLabel(detail.approval_state) || t("scheduleFailed")}
                                </Typography>
                                <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1, flexWrap: "wrap", minWidth: 0 }}>
                                    <Typography sx={{ fontSize: "15px", lineHeight: "26px", color: "#dc2626", wordBreak: "break-all", minWidth: 0 }}>
                                        {detail.send_error}
                                    </Typography>
                                    {/* 일부만 실패한 메일은 다시 보내지 않는다 — 이미 받은 사람에게 또 간다. */}
                                    {sendState === "failed" ? (
                                        <Button variant="outlined" size="small" onClick={handleResend} sx={{ flexShrink: 0, fontSize: "14px" }}>
                                            {t("resend")}
                                        </Button>
                                    ) : null}
                                </Box>
                            </>
                        ) : null}
                        {detail.secure ? (
                            <>
                                <Typography sx={{ fontSize: "15px", lineHeight: "26px", color: "#475569" }}>
                                    {t("secureMail")}
                                </Typography>
                                <Typography sx={{ fontSize: "15px", lineHeight: "26px", wordBreak: "break-all" }}>
                                    {t("viewableUntil", { time: formatOpenTime(detail.secure.expires_at) })}
                                    {detail.secure.hint ? ` · ${t("hintWith", { hint: detail.secure.hint })}` : ""}
                                </Typography>
                            </>
                        ) : null}
                        {receipts.length > 0 ? (
                            <>
                                <Typography sx={{ fontSize: "15px", lineHeight: "26px", color: "#475569" }}>
                                    {t("readReceipt")}
                                </Typography>
                                <Box sx={{ minWidth: 0 }}>
                                    {receipts.map((receipt) => (
                                        <ReceiptLine key={`${receipt.kind}:${receipt.recipient}`} receipt={receipt} />
                                    ))}
                                </Box>
                            </>
                        ) : null}
                        {/* 첨부도 속성 줄 하나(2026-11-03 사용자 지시 "정리") — 이름 칸 "첨부", 값 칸에 개수 · 크기 · 전체 내려받기와 그 아래 파일 칩.
                            전에는 첨부만 왼쪽 끝부터 따로 서서 위 속성 줄과 맞춤이 달랐다. */}
                        {detail.attachments.length > 0 ? (
                            <>
                                <Typography sx={{ fontSize: "15px", lineHeight: "26px", color: "#475569" }}>{t("attachmentsLabel")}</Typography>
                                <Box sx={{ minWidth: 0 }}>
                                    <AttachmentsHeader messageSeq={detail.seq} subject={String(detail.subject ?? "")} attachments={detail.attachments} />
                                    <Stack direction="row" useFlexGap spacing={1} sx={{ mt: 0.75, flexWrap: "wrap", minWidth: 0 }}>
                                        {detail.attachments.map((att) => (
                                            <AttachmentChip key={att.uuid} messageSeq={detail.seq} attachment={att} />
                                        ))}
                                    </Stack>
                                </Box>
                            </>
                        ) : null}
                    </Box>
                    {hasRemoteImages && !showRemoteImages ? (
                        <Box
                            sx={{
                                mt: 1.5,
                                py: 1,
                                pl: 2,
                                pr: 1,
                                // 차단 안내 — 테두리 없이 붉은 계열 배경
                                bgcolor: "#fef2f2",
                                borderRadius: 1,
                                display: "flex",
                                alignItems: "center",
                                gap: 2, // 데스크탑은 차단 문구 바로 옆에 버튼
                                // 모바일(md 미만)은 폭이 좁아 버튼을 오른쪽 끝으로 보낸다(2026-09-03 사용자 요청).
                                justifyContent: { xs: "space-between", md: "flex-start" },
                            }}
                        >
                            <Typography sx={{ fontSize: "13.5px", color: "#991b1b" }}>
                                {t("externalImagesBlocked")}
                            </Typography>
                            <Button
                                size="small"
                                color="error"
                                onClick={() => setAllowRemoteImages(true)}
                                sx={{ fontSize: "13.5px" }}
                            >
                                {t("showImages")}
                            </Button>
                        </Box>
                    ) : null}
                </Box>
                {/* 대화 띠(2026-10-20) — 같은 대화의 메일들(오래된 것부터). 보고 있는 메일을 칠하고, 다른 줄을 누르면 그 메일을 연다. */}
                {thread.length > 1 && (
                    <MailHistoryTable
                        items={thread}
                        currentSeq={detail.seq}
                        onSelect={onSelectThreadMessage}
                    />
                )}
                {/* 본문 도구 — 내용에 관한 도구(복사·번역)는 본문 바로 위에 둔다(헤더 액션 바는 메일 단위 조작 전용). */}
                <Stack
                    direction="row"
                    alignItems="center"
                    justifyContent="flex-start"
                    spacing={0.5}
                    // 상단 여백은 좌우 여백(16px)과 같게
                    sx={{ px: 2, pt: 2 }}
                >
                    {/* 본문 복사 — 번역하기 왼쪽 */}
                    <Tooltip title={t("copyBody")}>
                        <IconButton size="small" onClick={copyBody} aria-label={t("copyBody")}>
                            {bodyCopied ? (
                                <CheckIcon sx={{ fontSize: 20, color: "#2f9e5b" }} />
                            ) : (
                                <ContentCopyOutlinedIcon sx={{ fontSize: 20 }} />
                            )}
                        </IconButton>
                    </Tooltip>
                    {/* 주고받은 메일 — 이 메일 말고도 있을 때만(번역 단추와 같은 모양). 누르면 아래에 표가 펴진다. */}
                    {historyCount > 0 ? (
                        <Button
                            size="small"
                            variant="outlined"
                            color="inherit"
                            startIcon={<HistoryIcon sx={{ fontSize: 18 }} />}
                            endIcon={historyOpen ? <ExpandLessIcon sx={{ fontSize: 18 }} /> : <ExpandMoreIcon sx={{ fontSize: 18 }} />}
                            aria-expanded={historyOpen}
                            onClick={() => setHistoryOpen((v) => !v)}
                            sx={{ fontSize: "14px", color: "#334155", borderColor: "#cbd5e1" }}
                        >
                            {t("historyButton", { count: historyCount })}
                        </Button>
                    ) : null}
                    {!isDraft && (!koreanMail || (translation && showTranslation)) ? (
                        <Button
                            size="small"
                            variant="outlined"
                            color="inherit"
                            disabled={translating}
                            startIcon={
                                translating ? <CircularProgress size={16} /> : <TranslateIcon sx={{ fontSize: 18 }} />
                            }
                            onClick={() => void handleTranslate()}
                            // 번역하기는 맨 뒤(2026-11-03 사용자 지시). 앞 단추(주고받은 메일)와 8px 더 띄운다 — 줄의 기본 4px 만으로는 붙어 보였다.
                            sx={{ ml: historyCount > 0 ? "12px !important" : undefined, fontSize: "14px", color: "#334155", borderColor: "#cbd5e1" }}
                        >
                            {translation && showTranslation ? t("showOriginal") : t("translate")}
                        </Button>
                    ) : null}
                </Stack>
                {historyOpen && history && historyCount > 0 ? (
                    <MailHistoryTable
                        title={t("historyTitle", { address: history.address })}
                        items={historyItems}
                        hideWho
                        currentSeq={detail.seq}
                        onSelect={onSelectThreadMessage}
                        note={historyCount > historyItems.length ? t("historyRecentOnly", { count: historyItems.length, total: historyCount }) : undefined}
                    />
                ) : null}
                {/* AI 번역 배너 — 번역본을 보는 동안 안내(16px)와 내용 요약(15px, 길면 개행)을 보여준다. */}
                {showTranslation && translation ? (
                    <Box
                        sx={{
                            mx: 2,
                            mt: 1,
                            px: 1.5,
                            py: 1.25,
                            bgcolor: "#eef4ff",
                            border: "1px solid #c7d7fe",
                            borderRadius: 1,
                            display: "flex",
                            alignItems: "center",
                            gap: 2,
                        }}
                    >
                        {/* 아이콘 좌우 여백은 같게(왼쪽 px 1.5 + mx 0.5 = 오른쪽 gap 2) */}
                        <TranslateIcon sx={{ fontSize: 30, color: "#2563eb", flexShrink: 0, mx: 1.5 }} />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography sx={{ fontSize: 16, color: "#1e3a8a", fontWeight: 600 }}>
                                {t("aiTranslateNote")}
                            </Typography>
                            {translation.summary ? (
                                <Typography
                                    sx={{
                                        fontSize: 15,
                                        color: "#111",
                                        mt: 0.25,
                                        lineHeight: 1.5,
                                        whiteSpace: "pre-wrap",
                                        wordBreak: "break-word",
                                    }}
                                >
                                    {translation.summary}
                                </Typography>
                            ) : null}
                        </Box>
                    </Box>
                ) : null}
                {/* 본문 — 번역본을 볼 때는 번역된 HTML/평문을 같은 뷰어(sanitize·iframe)로 그린다. */}
                {showTranslation && translation ? (
                    <MailBodyFrame
                        html={translation.body_html}
                        text={translation.body_text}
                        allowRemoteImages={showRemoteImages}
                    />
                ) : (
                    <MailBodyFrame
                        html={detail.body_html}
                        text={detail.body_text}
                        allowRemoteImages={showRemoteImages}
                    />
                )}
            </Box>
        </Box>
    );
}
