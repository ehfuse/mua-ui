import { t } from "../i18n";
/**
 * 메일(MUA) 레이아웃 — ListLayout(툴바 헤더 + 메시지 목록 + 오른쪽 상세 패널).
 *
 * 데이터는 로그인 토큰의 사용자(account_seq) 기준으로 AS 가 스코핑하므로 코드마켓/대시보드 어느 셸에 마운트해도 동작한다.
 * 목록 재조회는 필터(계정/폴더/검색/미읽음/중요) 변화를 effect 가 보고 호출하고, realtime(mua.mail.changed)은 조용히 갱신한다.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Box, Button, Checkbox, Drawer, Fab, Portal, Stack, Typography } from "@mui/material";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import { ListLayout } from "@ehfuse/mui-dashboard-layout";
import { VirtualDataTable } from "@ehfuse/mui-virtual-data-table";
import { Tab, Tabs } from "@mui/material";
import { ConfirmDialog, ErrorAlert, WarningAlert } from "@ehfuse/alerts";
import type { BulkMessageAction } from "../apis/mailApi";
import { useIsMobile } from "../internal/useIsMobile";
import { mfs } from "../internal/mobileFontScale";
import { useMobileSearchOverlay } from "../internal/mobileSearchOverlay";
import { getMuaSubPageBridge } from "../internal/subPageBridge";
import { isMailSidebarFilled, markMailSidebarFilled, takeMailEntry } from "../internal/entryBootstrap";
import { DefaultMobileCardListLayout, DefaultMobileDetailDialog } from "../internal/mobileDefaults";
import { MOBILE_EDGE_GAP, MobileListLoadingMoreSpinner, findScrollParent } from "../internal/mobileParts";
import { useMuaConfig, useMuaLogined } from "../MuaProvider";
import { invalidateSenderContacts, useSenderContacts } from "../controllers/senderContacts";
import { MAIL_FOLDER_LABELS } from "../models/subPage";
import { mailApi, unwrap } from "../apis/mailApi";
import { useMailRealtime, type MailChangedData } from "../apis/useMailRealtime";
import { useComposeController } from "../controllers/composeController";
import { useMailController } from "../controllers/mailController";
import { listParamsOf, resetKeptReadMessages } from "../controllers/mailActions";
import { beginMailScreenEntry, takeMailScreenEntry } from "../internal/screenEntry";
import { mailboxUsageTarget } from "../internal/mailboxUsage";
import { MAIL_PAGE_SIZE } from "../models/types";
import type {
    MailAccount,
    MailFilters,
    MailFolderCounts,
    MailLabel,
    MailListFolder,
    MailMessageDetail,
    MailMessageListItem,
    MailThreadEntry,
    MailMoveTarget,
    MailMoveTargetOption,
    MailUserFolder,
} from "../models/types";
import { useHeaderConfig } from "./Header";
import { MailBulkActionBar } from "./components/MailBulkActionBar";
import { ContextMenu, useContextMenu, type ContextMenuItem } from "../internal/ContextMenu";
import { StarRoundedIcon, TrashIcon } from "../internal/icons";
import { ForwardArrowIcon, ReplyAllArrowIcon, ReplyArrowIcon } from "./components/MailActionIcons";
import MarkEmailReadOutlinedIcon from "@mui/icons-material/MarkEmailReadOutlined";
import MarkEmailUnreadOutlinedIcon from "@mui/icons-material/MarkEmailUnreadOutlined";
import ReportGmailerrorredOutlinedIcon from "@mui/icons-material/ReportGmailerrorredOutlined";
import RestoreFromTrashOutlinedIcon from "@mui/icons-material/RestoreFromTrashOutlined";
import OpenInNewOutlinedIcon from "@mui/icons-material/OpenInNewOutlined";
import DraftsOutlinedIcon from "@mui/icons-material/DraftsOutlined";
import DriveFileMoveOutlinedIcon from "@mui/icons-material/DriveFileMoveOutlined";
import { FolderIcon } from "../internal/FolderIcon";
import InboxOutlinedIcon from "@mui/icons-material/InboxOutlined";
import RuleOutlinedIcon from "@mui/icons-material/RuleOutlined";
import { ConfirmActionPopper } from "@ehfuse/mui-confirm-action";
import { requestMailAccountForm, requestMailManage, requestMailRuleForm } from "../internal/manageRequest";
import { subscribeMailRefresh } from "../internal/refreshRequest";
import { MailManageHost } from "./MailManageHost";
import { MailHeaderActions, type MailViewMode } from "./components/MailHeaderActions";
import { MailMobileTop } from "./components/MailMobileTop";
import type { ComponentType, ReactNode } from "react";
import type { MuaMobileCardListLayoutProps } from "../types/config";
import { MailMobileList } from "./components/MailMobileList";
import { asMenuRows, labelGroupOf, labelScopeOf, labelsInScope, mergeLabelsByName, tabLabelsOf } from "../models/labelScope";
import { MailMobileOwnScroll } from "./components/MailMobileOwnScroll";
import { MessageDetailPanel } from "./components/MessageDetailPanel";
import { getMailColumns } from "./configs/table";
import { MAIL_DRAG_TYPE, beginMailDrag, endMailDrag, mailDropAccepts } from "../internal/mailDrag";
import LabelOutlinedIcon from "@mui/icons-material/LabelOutlined";
import AddIcon from "@mui/icons-material/Add";
import { LabelCheckIcon, MailLabelMark, MailLabelMenu, autoLabelsFirst, isAutoLabel, labelCheckStates, labelColor } from "./components/MailLabels";
import { MailLabelFormDialog } from "./dialogs/MailLabelsList";
import { ComposeDialog } from "./dialogs/ComposeDialog";
import { toRouteFolder } from "../utils/routeFolder";
import { MailboxUsageGauge } from "./components/MailboxUsageGauge";


/** 지난번 메일 메뉴(폴더 · 계정 · 메일함) — 메뉴를 옮기면 갈래 탭을 전체로 돌리려고 쥔다(모든 메일 화면이 함께 쓴다). */
let lastMailRouteKey: string | null = null;
/** 보기 타입 저장 키 */
const VIEW_MODE_STORAGE_KEY = "mua-mail-view-mode";
/**
 * 폰 메일 목록의 마지막 모습 — 거르기(계정 · 폴더 · 검색 · 갈래)별(0.3.181, 2026-10-19 사용자 지적 "메일 페이지로 갈 때마다 다시 렌더링돼 깜빡인다").
 * 다른 탭에 갔다 오면 메일 상태가 비워진 채 다시 받아 그동안 목록이 비었다 — 받는 동안 이것을 그대로 보인다(새로고침하면 비워진다).
 */
const lastMobileRows = new Map<string, MailMessageListItem[]>();

interface MailLayoutProps {
    /**
     * 모바일 서브페이지(mfd 풀스크린 슬라이드) 안에 폴더 고정으로 마운트될 때의 설정.
     * 다이얼로그 본문에는 라우트 파라미터가 없으므로 폴더·계정을 props 로 받는다(MailSubPages).
     * 없으면 라우트(`mail` / `mail/account/:accountSeq` / `mail/:folder`)가 폴더를 정한다.
     */
    embedded?: {
        folder: MailListFolder; // 고정 폴더
        accountSeq?: number; // 받은편지함일 때 계정별(0/생략 = 전체 계정)
        folderSeq?: number; // 사용자 메일함(folder=custom)일 때 메일함 seq
        /**
         * 페이지 모드 — 폴더는 고정하되 서브페이지 다이얼로그 안이 아니라 라우트 페이지(모바일 하단 탭)로 그린다.
         * 다이얼로그 제목 브리지(건수/제목)를 쓰지 않고, 카드 목록 래퍼도 페이지 여백을 갖는다(inDialog=false).
         */
        inline?: boolean;
    };
}

/**
 * 메일 레이아웃 컴포넌트 — 폴더는 라우트(또는 embedded props)가 정한다(사이드바 메뉴와 1:1).
 *   `mail` = 받은편지함(전체 계정) · `mail/account/:accountSeq` = 계정별 받은편지함 · `mail/:folder` = 그 외 폴더(계정 선택 유지)
 * 데스크탑 = ListLayout 표 + 오른쪽 상세 패널, 모바일 = 카드 목록(MobileCardListLayout) + 상세/작성/계정 mfd 슬라이드.
 */
/**
 * 모바일 목록 껍데기 — 탭 머리를 쓰는 경우(inlineTop)에는 검색·필터 상자를 그리는 목록 래퍼를 거치지 않고 내용만 놓는다.
 * 래퍼를 거치면 그 머리 상자(검색칸 + "안 읽음" 스위치)가 탭 위에 한 번 더 선다.
 */
function MobileListShell({
    inlineTop,
    Layout,
    header,
    searchOverlayOpen,
    inDialog,
    children,
}: {
    inlineTop: boolean;
    Layout: ComponentType<MuaMobileCardListLayoutProps>;
    header: MuaMobileCardListLayoutProps["header"];
    searchOverlayOpen: boolean;
    inDialog: boolean;
    children: ReactNode;
}) {
    if (inlineTop) return <Box sx={{ minWidth: 0 }}>{children}</Box>;
    return (
        <Layout header={header} searchOverlayOpen={searchOverlayOpen} storageKey="mail-mobile-list" inDialog={inDialog}>
            {children}
        </Layout>
    );
}

/** 목록을 다시 읽을 거르기 열쇠 — 사용자 메일함 번호(mailFolderSeq)도 든다. */
function filterKeyOf(filters: MailFilters): string {
    return `${filters.mailAccountSeq}|${filters.folder}|${filters.mailFolderSeq}|${filters.search}|${filters.unreadOnly}|${filters.starredOnly}|${filters.labelSeq}|${(filters.labelGroup ?? []).join(",")}|${filters.dateFrom ?? ""}|${filters.dateTo ?? ""}`;
}

export default function MailLayout({ embedded }: MailLayoutProps = {}) {
    const controller = useMailController();
    const params = useParams<{ folder?: string; accountSeq?: string; folderSeq?: string }>();
    const navigate = useNavigate();
    // ⚠️ 아래 effect 의존성은 embedded 객체가 아니라 원시값으로 둔다 — 호출부(MailSubPages)가 렌더마다 새 객체를
    //    만들고, 서브페이지 제목/건수 스토어 갱신이 호스트를 다시 그리므로 객체 의존성이면 무한 갱신 루프가 된다.
    const isEmbedded = Boolean(embedded);
    // 페이지 모드(하단 탭) — 다이얼로그 전용 처리(제목 브리지·inDialog)는 끈다.
    const isInline = Boolean(embedded?.inline);
    const embeddedFolder = embedded?.folder;
    const embeddedAccountSeq = embedded?.accountSeq ?? 0;
    // 사용자 메일함(`mail/folder/:folderSeq` 또는 embedded custom)
    const routeUserFolderSeq = isEmbedded
        ? embeddedFolder === "custom"
            ? (embedded?.folderSeq ?? 0)
            : 0
        : params.folderSeq !== undefined
          ? Number(params.folderSeq) || 0
          : 0;
    const routeFolder: MailListFolder =
        routeUserFolderSeq > 0 ? "custom" : (embeddedFolder ?? toRouteFolder(params.folder));
    // 계정별 받은편지함의 계정 seq(-1 = 계정을 지정하지 않음 → 현재 선택 유지).
    //  - embedded 받은편지함: 지정 계정(0 = 전체) · embedded 다른 폴더: 유지 · 라우트: `mail/account/:accountSeq` 만 지정
    const routeAccountSeq = isEmbedded
        ? embeddedFolder === "inbox"
            ? embeddedAccountSeq
            : -1
        : params.accountSeq !== undefined
          ? Number(params.accountSeq) || 0
          : -1;
    const isInboxRoute = isEmbedded
        ? embeddedFolder === "inbox"
        : params.folder === undefined && routeUserFolderSeq === 0;
    const { state } = controller;
    const isMobile = useIsMobile();
    // 모바일: 서브페이지 제목바 돋보기 ↔ 검색/필터 오버레이(코드샵 목록 화면과 동일).
    const searchOverlay = useMobileSearchOverlay();
    const searchOverlayOpen = searchOverlay.useValue("open") as boolean;
    useEffect(() => {
        if (!isMobile) {
            return;
        }
        searchOverlay.setValue("active", true);
        return () => {
            searchOverlay.setValue("active", false);
            searchOverlay.setValue("open", false);
        };
    }, [isMobile, searchOverlay]);
    const logined = useMuaLogined();
    // 모바일 셸(카드 목록 래퍼·상세 다이얼로그)은 앱이 주입하면 그것을, 없으면 패키지 기본을 쓴다.
    const { mobile: mobileConfig, appHostsMailManage } = useMuaConfig();
    const muaConfig = useMuaConfig();
    // 메일 창(0.4.12) — 이 창이 보여 줄 메일(0=보통 화면). 뜨자마자 그 메일을 연다.
    const windowMessageSeq = Number(muaConfig.windowMessageSeq ?? 0) || 0;
    const MobileCardListLayout = mobileConfig?.CardListLayout ?? DefaultMobileCardListLayout;
    const MobileDetailDialog = mobileConfig?.DetailDialog ?? DefaultMobileDetailDialog;

    // 서버 목록은 관리 다이얼로그용으로 **내 모든 팀** 공용을 담는다(in_sidebar=보기 범위 여부, 2026-09-03).
    // 셸(계정 필터·작성·이동 등)은 보기 범위 것만 쓴다 — 범위 밖 계정의 메일은 서버가 어차피 안 준다.
    const allAccounts = state.useValue("accounts") as MailAccount[];
    const accounts = useMemo(() => allAccounts.filter((a) => a.in_sidebar !== false), [allAccounts]);
    const messages = state.useValue("messages") as MailMessageListItem[];
    const total = state.useValue("total") as number;
    const thread = (state.useValue("thread") as MailThreadEntry[] | undefined) ?? [];
    const loadingList = state.useValue("loadingList") as boolean;
    const filters = state.useValue("filters") as MailFilters;
    const selectedSeq = state.useValue("selectedSeq") as number;
    const detail = state.useValue("detail") as MailMessageDetail | null;
    const loadingDetail = state.useValue("loadingDetail") as boolean;
    // 목록에서 칠할 줄 — 대화 띠("이 대화 N통")에서 다른 메일을 열면 selectedSeq 가 목록에 없는 메일이 된다(대화로 묶인 목록은 대화마다 가장 최근 메일 한 줄).
    // 그때는 같은 대화의 줄을 칠해, 지금 보는 메일이 어느 줄에 묶여 있는지 보이게 한다(2026-12-09 사용자 지적 "선택한 메일이 왜 목록에는 없지").
    const listSelectedSeq = useMemo(() => {
        if (!(selectedSeq > 0) || messages.some((row) => row.seq === selectedSeq)) return selectedSeq;
        if (!thread.some((item) => item.seq === selectedSeq)) return selectedSeq;
        const threadSeqs = new Set(thread.map((item) => item.seq));
        return messages.find((row) => threadSeqs.has(row.seq))?.seq ?? selectedSeq;
    }, [selectedSeq, messages, thread]);
    const syncingSeqs = state.useValue("syncingSeqs") as number[];
    const syncing = syncingSeqs.length > 0;
    const error = state.useValue("error") as string;
    const counts = state.useValue("counts") as MailFolderCounts;
    // 색상 라벨(config.labels) — 켠 앱만 라벨 API 를 부르고 칩 · 탭 · 메뉴를 그린다(서버가 옛 것인 앱은 지금 화면 그대로).
    const labelsEnabled = Boolean(muaConfig.labels);
    // 메일 화면 진입 묶음(0.4.84) — 마운트할 때 한 번, 목록 첫 쪽 · 건수 · 라벨 · 규칙 · 설정 · 사용량을 GET /entry 한 건으로 받는다.
    // ⚠️ 이 effect 는 아래 로더 effect(라벨 · 첫 로드 · 거르기 · 설정)보다 **먼저** 선언한다 — 로더들이 같은 커밋에서 이 묶음을 찾는다.
    // 쿼리는 같은 커밋의 effect 가 모두 돈 뒤(라우트 → 거르기 반영 뒤)의 거르기로 만든다(screenEntry.ts).
    useEffect(() => {
        if (!logined) return;
        beginMailScreenEntry(() => {
            const current = state.getValue("filters") as MailFilters;
            return {
                ...listParamsOf(current, 1, MAIL_PAGE_SIZE),
                // 사용량 게이지 · 앱 사이드바 판은 넓은 화면만 그린다.
                usage_seq: isMobile ? 0 : mailboxUsageTarget(state.getValue("accounts") as MailAccount[], current.mailAccountSeq),
                labels: labelsEnabled || undefined,
            };
        });
        // 마운트할 때 한 번 — 뒤의 동작(폴더 옮기기 · 쪽 넘기기)은 개별 라우트로 읽는다.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const storedLabels = state.useValue("labels") as MailLabel[];
    // 모든 라벨(칩을 찾을 때) · 지금 보는 메일함의 라벨 묶음(탭 · 머리 메뉴 · 새 라벨) — 공용 메일함은 그 메일함의 공용 라벨(2026-11-11).
    const allLabels = useMemo(() => (labelsEnabled ? storedLabels : []), [labelsEnabled, storedLabels]);
    const labelScope = labelScopeOf(allAccounts, filters.mailAccountSeq);
    const labels = useMemo(() => labelsInScope(allLabels, labelScope), [allLabels, labelScope]);
    // 갈래 탭의 라벨(0.4.74) — 전체 보기면 개인 + 내가 쓰는 공용 메일함의 공용 라벨(같은 이름은 하나). 달기 메뉴는 위 labels(메일함마다) 그대로.
    // 자동 분류(거래처 · 고객 · 주문 — kind)가 앞(0.4.119).
    const tabLabels = useMemo(() => autoLabelsFirst(tabLabelsOf(allLabels, allAccounts, filters.mailAccountSeq)), [allLabels, allAccounts, filters.mailAccountSeq]);
    // 고른 메일들에 다는 메뉴(0.4.75) — 공용 메일함을 보면 그 라벨 + 내 개인 라벨 이름, 전체 · 개인 보기면 탭과 같은 이름 목록.
    const menuLabels = useMemo(
        // 공용 메일함을 보면 조직 라벨만(개인 라벨은 공용 메일에 달지 않는다 — 0.4.108), 아니면 탭과 같은 목록.
        // 자동 분류는 서버가 단다 — 사람이 다는 메뉴에서 뺀다(0.4.119).
        () => (labelScope > 0 ? labels : tabLabels).filter((label) => !isAutoLabel(label)),
        [labelScope, labels, allLabels, tabLabels]
    );
    /** 라벨 탭을 골랐다 — 같은 이름 라벨 묶음까지 함께 거른다. */
    const pickLabelTab = useCallback(
        (labelSeq: number) => ({ labelSeq, labelGroup: labelGroupOf(allLabels, allAccounts, filters.mailAccountSeq, labelSeq) }),
        [allLabels, allAccounts, filters.mailAccountSeq]
    );
    // 새로고침으로 기억한 라벨 탭 · 라벨 목록이 늦게 온 경우 — 묶음을 다시 맞추고, 고른 seq 가 탭 대표가 아니면 대표로 바꾼다.
    useEffect(() => {
        if (!(filters.labelSeq > 0) || allLabels.length === 0) return;
        const group = labelGroupOf(allLabels, allAccounts, filters.mailAccountSeq, filters.labelSeq);
        const head = tabLabels.find((label) => group.includes(label.seq));
        const labelSeq = head ? head.seq : filters.labelSeq;
        if (labelSeq !== filters.labelSeq || group.join(",") !== (filters.labelGroup ?? []).join(",")) state.actions.setFilters({ labelSeq, labelGroup: group });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filters.labelSeq, filters.mailAccountSeq, allLabels, allAccounts, tabLabels]);
    /** 메일 한 통에 달 수 있는 라벨 — 그 메일의 메일함 묶음(공용 메일이면 그 공용 라벨). */
    const labelsForRow = useCallback(
        // 그 메일 자리(공용 메일함 · 개인)의 라벨 + 내 개인 라벨 + 탭에 선 라벨 이름(0.4.75 — 이름으로 다시 쓴다. 서버가 그 자리 라벨로 바꿔 달고 없으면 만든다).
        // 탭 라벨도 넣는다(0.4.100, 2026-11-25 사용자 지적 "수원대학교 라벨이 왜 안 나오지") — 전체 보기 탭에는 공용 메일함 라벨이 서는데,
        // 개인 메일의 메뉴에는 그 자리 · 개인 라벨만 떠 탭에 보이는 라벨을 달 수 없었다.
        // 자동 분류(거래처 · 고객 · 주문 — kind)는 서버가 단다 — 줄 메뉴에서도 뺀다(0.4.121, 2026-12-03 사용자 "이제 거래처 라벨은 필요없어. 자동탭 분류되니까").
        (row: { mail_account_seq: number }) =>
            mergeLabelsByName(labelsInScope(allLabels, labelScopeOf(allAccounts, row.mail_account_seq))).filter((label) => !isAutoLabel(label)),
        [allLabels, allAccounts, tabLabels]
    );
    useEffect(() => {
        if (labelsEnabled && logined) void state.actions.loadLabels();
    }, [labelsEnabled, logined, state.actions]);

    // 서브페이지 제목바 — 건수 "(N)" 와, 계정별 받은편지함이면 폴더명 대신 계정 이름을 올린다.
    useEffect(() => {
        if (!isEmbedded || isInline) return;
        getMuaSubPageBridge()?.setCount?.(total);
        return () => getMuaSubPageBridge()?.setCount?.(null);
    }, [isEmbedded, isInline, total]);
    const allFolders = state.useValue("folders") as MailUserFolder[];
    const folders = useMemo(() => allFolders.filter((f) => f.in_sidebar !== false), [allFolders]);
    const currentUserFolder = useMemo(
        () => (filters.folder === "custom" ? folders.find((f) => f.seq === filters.mailFolderSeq) : undefined),
        [filters.folder, filters.mailFolderSeq, folders]
    );
    const embeddedAccountLabel = useMemo(() => {
        if (!isEmbedded) return null;
        if (routeUserFolderSeq > 0) return currentUserFolder?.name ?? t("mailbox");
        if (routeAccountSeq <= 0) return null;
        const account = accounts.find((a) => a.seq === routeAccountSeq);
        return account ? account.name || account.email : null;
    }, [isEmbedded, routeAccountSeq, routeUserFolderSeq, currentUserFolder, accounts]);
    useEffect(() => {
        if (!isEmbedded || isInline) return;
        getMuaSubPageBridge()?.setTitle?.(embeddedAccountLabel);
        return () => getMuaSubPageBridge()?.setTitle?.(null);
    }, [isEmbedded, isInline, embeddedAccountLabel]);

    /** 계정·건수를 다시 읽는다(계정 저장/삭제/동기화 후). */
    const refreshAccounts = useCallback(() => {
        void state.actions.loadAccounts().then(() => state.actions.loadCounts());
    }, [state.actions]);

    /** 목록·건수를 다시 읽는다(발송/임시저장 후). */
    const refreshList = useCallback(() => {
        void state.actions.loadMessages({ silent: true });
        void state.actions.loadCounts();
    }, [state.actions]);
    // 당겨서-새로고침(모바일 서브페이지 다이얼로그가 requestMailRefresh 로 부른다) — 목록·건수를 다시 읽고 끝날 때까지 기다린다.
    useEffect(
        () =>
            subscribeMailRefresh(async () => {
                await Promise.all([state.actions.loadMessages({ silent: true }), state.actions.loadCounts()]);
            }),
        [state.actions]
    );

    // 계정 폼·관리 다이얼로그·규칙 폼은 MailManageHost 가 그린다 — 여기서는 요청(manageRequest)만 보낸다.
    const compose = useComposeController({ onSent: refreshList, onDraftSaved: refreshList });

    // 최초 1회: 계정·메일함·규칙은 진입 부트스트랩 1건(takeMailEntry)에서 받고 건수만 따로 읽는다.
    // 메일 경로 새로고침이면 이 화면(자식)의 effect 가 셸 사이드바 훅보다 먼저 돌아 여기가 먼저 찜하고,
    // 사이드바 훅이 먼저 돌았으면 null 이 와서 그쪽이 채우는 것을 기다린다(요청은 어느 쪽이든 1건).
    // 이미 사이드바가 채워 둔 뒤(메일 화면 재진입)면 그대로 이어받아 건수만 읽는다 — 셸이 realtime·팀 전환을
    // 따라가므로 다시 읽을 이유가 없다(0.3.79). 규칙은 메일 화면만 쓰므로 못 받으면 개별 라우트로 읽는다.
    const initialLoadRef = useRef(false);
    useEffect(() => {
        if (initialLoadRef.current) return;
        initialLoadRef.current = true;
        const accountEntry = isMailSidebarFilled("accounts") ? null : takeMailEntry("accounts");
        if (accountEntry) {
            void accountEntry.then((rows) => {
                // 줄 것이 없으면(요청 실패·재진입) 계정부터 개별 라우트로 읽는다 — refreshAccounts 가 건수까지 본다.
                if (!rows) return refreshAccounts();
                state.setValue("accounts", rows);
                markMailSidebarFilled("accounts", true);
                void state.actions.loadCounts();
            });
        }
        // 계정을 이어받았으면 건수는 아래 거르기 effect 가 읽는다(0.4.84 — 예전엔 여기서도 읽어 진입마다 /counts 가 두 번 나갔다).
        const folderEntry = isMailSidebarFilled("folders") ? null : takeMailEntry("folders");
        if (folderEntry) {
            void folderEntry.then((rows) => {
                if (!rows) return void state.actions.loadFolders();
                state.setValue("folders", rows);
                markMailSidebarFilled("folders", true);
            });
        }
        const ruleEntry = takeMailEntry("rules");
        if (ruleEntry) {
            void ruleEntry.then((rows) => (rows ? state.setValue("rules", rows) : void state.actions.loadRules()));
        }
    }, [refreshAccounts, state, state.actions]);

    // 라우트 → 필터(사이드바 메뉴 클릭/직접 진입). 필터 변화가 아래 effect 로 목록을 다시 읽는다.
    //  - 계정별 받은편지함: 폴더=받은편지함 + 그 계정
    //  - 받은편지함(전체): 폴더=받은편지함 + 전체 계정
    //  - 그 외 폴더: 폴더만 바꾸고 계정 선택은 유지(계정별 받은편지함에서 고른 계정이 다른 폴더에도 이어진다)
    //  - 메뉴를 옮기면 갈래 탭(안 읽음 · 별표 · 라벨)은 전체로 돌린다(2026-10-27 사용자 지시 — 라벨 탭을 고른 채 다른 메일함으로 가면
    //    그 메일함에서도 라벨로 걸러져 메일이 없는 것처럼 보였다).
    //    처음 들어올 때(새로고침)는 지난번에 고른 탭을 그대로 둔다(storeMailScope 로 기억한 값). 메일 화면은 메뉴마다 새로 그려지므로
    //    "지난 메뉴" 는 컴포넌트 밖(lastMailRouteKey)에 둔다 — 새로고침이면 비어 있다.
    useEffect(() => {
        const routeKey = `${routeFolder}|${routeAccountSeq}|${routeUserFolderSeq}|${isInboxRoute}`;
        const moved = lastMailRouteKey !== null && lastMailRouteKey !== routeKey;
        lastMailRouteKey = routeKey;
        const scopeReset = moved ? { unreadOnly: false, starredOnly: false, labelSeq: 0 } : {};
        if (routeAccountSeq >= 0) {
            state.actions.setFilters({ ...scopeReset, folder: "inbox", mailAccountSeq: routeAccountSeq });
        } else if (isInboxRoute) {
            state.actions.setFilters({ ...scopeReset, folder: "inbox", mailAccountSeq: 0 });
        } else if (routeUserFolderSeq > 0) {
            // 사용자 메일함(규칙 메일함)은 메일 계정에 묶이지 않는다 — 여러 계정의 메일이 함께 든다. 앞서 본 계정별 받은편지함의 계정을 이어 두면
            // 그 계정 메일만 걸러져, 다른 계정 메일만 든 메일함이 "메일이 없습니다" 로 보였다(2026-12-08 — A·B·C·D 계정을 오가다 규칙 메일함에 들어가면 간헐적으로 빔).
            state.actions.setFilters({ ...scopeReset, folder: "custom", mailFolderSeq: routeUserFolderSeq, mailAccountSeq: 0 });
        } else {
            state.actions.setFilters({ ...scopeReset, folder: routeFolder, mailFolderSeq: 0 });
        }
    }, [routeFolder, routeAccountSeq, routeUserFolderSeq, isInboxRoute, state.actions]);

    // 메일 딥링크 `?message=<seq>`(2026-10-23 사용자 지시 "링크를 누르면 목록으로 간 뒤 메일 상세도 열리게") — 새 메일 알림 · 다른 화면의 "메일 보기" 가
    // 목록 주소에 메일 번호를 달아 보낸다. 목록의 첫 쪽에 없어도 번호로 읽어 연다(selectMessage 가 상세를 번호로 받고 읽음으로 바꾼다).
    //  · 위의 라우트 → 거르기 effect 뒤에 둔다 — 거르기가 폴더 · 계정을 바꾸면 선택을 비우므로, 그보다 먼저 열면 바로 닫힌다.
    //  · 주소에서 먼저 지운다(replace) — 새로고침 · 뒤로가기에 또 열리지 않고, 폰 상세 창(useModal)이 쌓는 기록 칸이 그 위에 선다(뒤로가기 = 상세만 닫힘).
    //  · 서브페이지 창(폴더 고정 embedded)은 밑 화면 주소를 함께 보므로 라우트 화면 · 하단 탭 목록만 읽는다.
    const [searchParams, setSearchParams] = useSearchParams();
    const location = useLocation();
    const deepLinkSeq = !isEmbedded || isInline ? Number(searchParams.get("message") ?? 0) || 0 : 0;
    useEffect(() => {
        if (!(deepLinkSeq > 0)) return;
        setSearchParams(
            (prev) => {
                const next = new URLSearchParams(prev);
                next.delete("message");
                return next;
            },
            { replace: true, state: location.state }
        );
        // 목록에 없던 메일이면 selectMessage 가 건수를 줄이지 못한다 — 다 읽은 뒤 서버 건수로 맞춘다.
        void state.actions.selectMessage(deepLinkSeq).then(() => state.actions.loadCounts());
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [deepLinkSeq]);

    // 필터가 바뀌면 목록·건수 재조회
    // 사용자 메일함 번호(mailFolderSeq)도 열쇠에 든다(2026-10-21) — 빠져 있어 메일함끼리 옮기면(광고 → 정보) 목록은 비우고 "불러오는 중" 만 켠 채
    // 다시 받지 않아, 다음 실시간 갱신까지 스피너만 돌았다.
    const filterKey = filterKeyOf(filters);
    // 받은 목록을 거르기별로 적어 두고, 다시 받는 동안(비어 있을 때) 그것을 보인다 — 폰 자기 스크롤 목록만 쓴다
    // 실제로 받은 뒤(읽는 중 → 끝)거나 목록이 있을 때만 적는다 — 화면을 막 연 빈 상태로 덮어쓰지 않게
    const listWasLoading = useRef(false);
    // 이 화면을 연 뒤 이 거르기로 실제로 받기를 마쳤나 — 마치기 전(막 연 빈 상태 · 읽는 중)에는 적어 둔 목록을 보인다
    const [loadedKey, setLoadedKey] = useState("");
    useEffect(() => {
        if (loadingList) {
            listWasLoading.current = true;
            return;
        }
        if (listWasLoading.current) {
            lastMobileRows.set(filterKey, messages);
            setLoadedKey(filterKey);
        } else if (messages.length > 0) lastMobileRows.set(filterKey, messages);
        listWasLoading.current = false;
    }, [filterKey, loadingList, messages]);
    const mobileRows = messages.length === 0 && loadedKey !== filterKey ? (lastMobileRows.get(filterKey) ?? messages) : messages;
    // 넓은 화면 표(config.keepListOnSwitch, 0.4.95) — 메일함을 옮겨 새 목록을 받는 동안 비우지 않는다:
    // 그 메일함을 받아 둔 목록이 있으면 그것, 없으면 보던 목록을 둔 채 표 위 스피너(loading)만 보이다 받으면 한 번에 바꾼다.
    const shownDesktopRows = useRef<MailMessageListItem[]>([]);
    const desktopRows =
        muaConfig.keepListOnSwitch && messages.length === 0 && loadedKey !== filterKey
            ? (lastMobileRows.get(filterKey) ?? shownDesktopRows.current)
            : messages;
    shownDesktopRows.current = desktopRows;
    // 안 읽음 목록에서 읽은 메일은 이 화면에 있는 동안만 남긴다 — 다른 화면으로 가면 버린다
    useEffect(() => () => resetKeptReadMessages(), []);
    // 마지막으로 읽은 거르기 — 마운트할 때 이 effect 는 낡은 거르기(전역 상태)로 한 번, 라우트 → 거르기 effect 가 바꾼 거르기로 또 한 번 돈다.
    // 첫 번째에서 이미 지금 거르기(context 값)로 읽었으므로 두 번째는 건너뛴다(0.4.84 — 메일 안에서 폴더를 옮기면 목록 · 건수가 진입 묶음과 함께 또 나갔다).
    const loadedFilterKeyRef = useRef("");
    useEffect(() => {
        const nowKey = filterKeyOf(state.getValue("filters") as MailFilters);
        if (loadedFilterKeyRef.current === nowKey) return;
        loadedFilterKeyRef.current = nowKey;
        void state.actions.loadMessages();
        void state.actions.loadCounts();
        // filterKey 로만 트리거한다.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filterKey]);

    // realtime — 새 메일/발송 변동 시 해당 폴더를 보고 있으면 조용히 갱신
    const handleRealtime = useCallback(
        (data: MailChangedData) => {
            const current = state.getValue("filters") as MailFilters;
            const sameAccount =
                current.mailAccountSeq === 0 || current.mailAccountSeq === Number(data.mail_account_seq ?? 0);
            // resync(끊겼다 돌아옴)는 어느 폴더가 바뀌었는지 모른다 — 보고 있는 목록을 그대로 다시 읽는다.
            if (data.resync || (sameAccount && (data.folder ?? "inbox") === current.folder)) {
                void state.actions.loadMessages({ silent: true });
            }
            void state.actions.loadCounts();
        },
        [state]
    );
    useMailRealtime({ enabled: logined, onEvent: handleRealtime });

    // 마지막에 고른 보내는 계정(mail_preference.last_account_seq) — 아래 설정 로딩 이펙트가 채운다.
    // 전역 상태에 둔다: 새 메일 창을 그리는 곳이 이 화면이 아니라 MailManageHost 라 둘이 같은 값을 봐야 한다.
    const lastAccountSeq = state.useValue("lastAccountSeq") as number;
    /**
     * 새 메일의 보내는 계정 — 마지막에 고른 계정 > 현재 보고 있는 계정 > 기본 발신 개인 계정 > 첫 계정.
     * "마지막에 고른 것" 을 앞에 두는 이유: 받은편지함을 이리저리 보다가 메일을 쓰는 경우가 많은데,
     * 그때 보고 있던 계정으로 발신자가 바뀌면 매번 다시 고르게 된다(2026-09-06).
     * 그 기억은 계정에 저장돼(mail_preference.last_account_seq) 다른 기기에서도 같다.
     */
    const defaultAccount = useMemo(
        () =>
            accounts.find((a) => a.seq === lastAccountSeq) ??
            accounts.find((a) => a.seq === filters.mailAccountSeq) ??
            accounts.find((a) => a.is_default) ??
            accounts[0],
        [accounts, filters.mailAccountSeq, lastAccountSeq]
    );
    /** 상세 메시지의 계정 */
    const detailAccount = useMemo(
        () => accounts.find((a) => a.seq === detail?.mail_account_seq) ?? defaultAccount,
        [accounts, detail, defaultAccount]
    );

    const handleCompose = useCallback(() => {
        if (!defaultAccount) {
            requestMailAccountForm(null); // 계정이 없으면 등록부터
            return;
        }
        compose.form.actions.openNew(defaultAccount);
    }, [defaultAccount, compose.form.actions]);

    /** 상세의 주소 클릭 → 그 주소를 받는 사람으로 새 메일(발신 계정 = 상세 메시지의 계정). */
    const handleComposeTo = useCallback(
        (address: string) => {
            if (!detailAccount) {
                requestMailAccountForm(null);
                return;
            }
            compose.form.actions.openNew(detailAccount, address);
        },
        [detailAccount, compose.form.actions]
    );

    // 보낸 사람이 주소록에 없으면 "주소록 추가" 아이콘을 보이고, 있으면 외부 이미지를 차단하지 않는다(신뢰 발신자).
    // 메일 화면에 들어오면 주소록을 새로 읽게 한다(편지를 열 때 읽는다 — 0.4.63).
    useEffect(() => {
        invalidateSenderContacts();
    }, []);
    const { canAddContact, trustedSender, addContact: handleAddContact } = useSenderContacts(detail?.from?.address, detailAccount);

    // 헤더 ⚙ = 관리 다이얼로그의 계정 탭 — 다이얼로그 자체는 MailManageHost 가 그린다.
    const handleManageAccounts = useCallback(() => requestMailManage("accounts"), []);

    const handleToggleStar = useCallback(
        (row: MailMessageListItem) => {
            void state.actions.applyMessageAction([row.seq], row.is_starred ? "unstar" : "star");
        },
        [state.actions]
    );

    const handleTrash = useCallback(
        (seq: number) => {
            // 목록의 줄은 대화 하나다 — 대화 전체를 버린다(2026-10-20).
            void state.actions.applyMessageAction([seq], "trash", undefined, true).then(() => state.actions.loadCounts());
        },
        [state.actions]
    );

    // 복수 선택(체크박스) — 폴더/검색이 바뀌면 비운다.
    const [checkedSeqs, setCheckedSeqs] = useState<Set<number>>(() => new Set());
    const toggleChecked = useCallback((seq: number) => {
        setCheckedSeqs((prev) => {
            const next = new Set(prev);
            if (next.has(seq)) next.delete(seq);
            else next.add(seq);
            return next;
        });
    }, []);
    const allChecked = messages.length > 0 && messages.every((row) => checkedSeqs.has(row.seq));
    const someChecked = messages.some((row) => checkedSeqs.has(row.seq));
    const toggleAllChecked = useCallback(() => {
        setCheckedSeqs(allChecked ? new Set() : new Set(messages.map((row) => row.seq)));
    }, [allChecked, messages]);
    useEffect(() => {
        setCheckedSeqs(new Set());
    }, [filterKey]);
    /** 선택 건 일괄 처리(영구 삭제는 확인). */
    const runBulkAction = useCallback(
        (action: BulkMessageAction) => {
            const seqs = messages.filter((row) => checkedSeqs.has(row.seq)).map((row) => row.seq);
            if (seqs.length === 0) return;
            const run = () =>
                // 고른 줄은 대화 하나씩이다 — 같은 대화의 메일 전부에 적용한다(별표는 서버가 그 줄에만).
                void state.actions.applyMessageAction(seqs, action, undefined, true).then((ok: boolean) => {
                    if (!ok) return;
                    setCheckedSeqs(new Set());
                    if (
                        seqs.includes(state.getValue("selectedSeq") as number) &&
                        action !== "read" &&
                        action !== "unread"
                    )
                        state.actions.clearSelection();
                    void state.actions.loadCounts();
                });
            // 확인은 액션 바의 팝퍼가 맡는다.
            run();
        },
        [messages, checkedSeqs, state]
    );
    const checkedRows = messages.filter((row) => checkedSeqs.has(row.seq));
    const checkedCount = checkedRows.length;
    /** 답장/전달 대상 — 체크 1건이면 그 메일, 체크가 없으면 열려 있는 상세. */
    const replyTargetSeq =
        checkedCount === 1
            ? (messages.find((row) => checkedSeqs.has(row.seq))?.seq ?? 0)
            : checkedCount === 0
              ? (detail?.seq ?? 0)
              : 0;
    /** 전달 대상 — 체크된 메일 전부(없으면 열려 있는 상세). */
    const forwardTargetSeqs = checkedCount > 0 ? checkedRows.map((row) => row.seq) : detail ? [detail.seq] : [];
    /** seq 목록으로 답장/전체 답장/전달 작성 창을 연다(상세가 없으면 받아 온다). */
    const composeFromSeqs = useCallback(
        async (seqs: number[], mode: "reply" | "replyAll" | "forward") => {
            if (seqs.length === 0) return;
            if (seqs.length > 20) {
                WarningAlert({ message: t("forwardLimit") });
                return;
            }
            try {
                const details = await Promise.all(
                    seqs.map(async (seq) =>
                        detail && detail.seq === seq
                            ? detail
                            : unwrap(await mailApi.getMessage(seq, false), t("loadMailFailed"))
                    )
                );
                const account = accounts.find((a) => a.seq === details[0].mail_account_seq) ?? defaultAccount;
                if (mode === "replyAll" && details[0].cc.length === 0) {
                    WarningAlert({ message: t("noReplyAllCc") });
                    return;
                }
                if (mode === "forward") compose.form.actions.openForwardMany(details, account);
                else compose.form.actions.openFromMessage(details[0], mode, account);
            } catch (error) {
                ErrorAlert({ message: error instanceof Error ? error.message : t("loadMailFailed") });
            }
        },
        [detail, accounts, defaultAccount, compose.form.actions]
    );
    const handleToolbarReply = useCallback(
        (mode: "reply" | "replyAll" | "forward") =>
            composeFromSeqs(mode === "forward" ? forwardTargetSeqs : replyTargetSeq > 0 ? [replyTargetSeq] : [], mode),
        [composeFromSeqs, forwardTargetSeqs, replyTargetSeq]
    );

    // 우클릭 메뉴(데스크탑 표) — 코드샵 지난행사 목록과 같은 Portal 메뉴. 행은 vdt(TableVirtuoso) 의 tr[data-index] 로 찾는다.
    const rowContextMenu = useContextMenu<MailMessageListItem>();
    const handleTableContextMenu = useCallback(
        (event: ReactMouseEvent<HTMLDivElement>) => {
            event.preventDefault();
            const rowEl = (event.target as HTMLElement).closest("tr[data-index]");
            const dataIndex = rowEl?.getAttribute("data-index");
            const row = dataIndex === null || dataIndex === undefined ? undefined : messages[Number(dataIndex)];
            if (!row) {
                rowContextMenu.close();
                return;
            }
            rowContextMenu.openHandler(row)(event);
        },
        [messages, rowContextMenu]
    );
    /**
     * 모바일 카드 길게 누르기 → 팝업 메뉴. 표 우클릭과 같은 메뉴(contextMenuItems)를 손가락 위치에 띄운다.
     * 길게 누르면 브라우저가 contextmenu 를 쏘는데, 그대로 두면 시스템 메뉴·텍스트 선택 핸들이 함께 떠서 막는다.
     * 이어지는 pointer/click 이 카드 onClick(상세 열기)으로 새지 않게 전파도 끊는다(2026-09-13).
     */
    const handleCardContextMenu = useCallback(
        (row: MailMessageListItem, event: ReactMouseEvent) => {
            event.preventDefault();
            event.stopPropagation();
            rowContextMenu.openHandler(row)(event);
        },
        [rowContextMenu]
    );
    /** 고른 메일(대화) 몇 통에 한 동작 — 우클릭 메뉴(한 통)와 사이드바로 끌어 놓기(체크한 메일 모두)가 같이 쓴다. */
    const applyToSeqs = useCallback(
        (seqs: number[], action: BulkMessageAction, move?: MailMoveTarget) =>
            void state.actions.applyMessageAction(seqs, action, move, true).then((ok: boolean) => {
                if (!ok) return;
                const stays = action === "read" || action === "unread" || action === "star" || action === "unstar";
                if (!stays) {
                    if (detail && seqs.includes(detail.seq)) state.actions.clearSelection();
                    // 옮긴 메일은 목록에서 빠진다 — 체크도 함께 푼다(남은 체크 수가 어긋나지 않게).
                    setCheckedSeqs((prev) => (seqs.some((seq) => prev.has(seq)) ? new Set([...prev].filter((seq) => !seqs.includes(seq))) : prev));
                }
                void state.actions.loadCounts();
            }),
        [state, detail]
    );
    const rowAction = useCallback(
        (row: MailMessageListItem, action: BulkMessageAction, move?: MailMoveTarget) => applyToSeqs([row.seq], action, move),
        [applyToSeqs]
    );
    const isTrashFolder = filters.folder === "trash";
    const isSpamFolder = filters.folder === "spam";
    // 예약편지함의 메일도 임시보관 행이다 — 답장·전달이 없고 열면 이어 쓴다.
    const isDraftFolder = filters.folder === "draft" || filters.folder === "scheduled";
    // 우클릭 메뉴의 스팸 신고/삭제 확인 팝퍼 — 우클릭한 지점을 가상 앵커로 쓴다.
    const [rowConfirm, setRowConfirm] = useState<{
        row: MailMessageListItem;
        kind: "spam" | "trash";
        anchor: { top: number; left: number };
    } | null>(null);
    const rowConfirmAnchor = useMemo(
        () =>
            rowConfirm
                ? {
                      getBoundingClientRect: () =>
                          ({
                              top: rowConfirm.anchor.top,
                              left: rowConfirm.anchor.left,
                              right: rowConfirm.anchor.left,
                              bottom: rowConfirm.anchor.top,
                              width: 0,
                              height: 0,
                              x: rowConfirm.anchor.left,
                              y: rowConfirm.anchor.top,
                              toJSON: () => ({}),
                          }) as DOMRect,
                  }
                : null,
        [rowConfirm]
    );
    /** 이동 대상 목록(우클릭 "이동 ▸" / 툴바 이동) — 사용자 메일함 + 받은편지함/스팸함/휴지통(현재 폴더 제외) */
    const moveTargets = useMemo<MailMoveTargetOption[]>(() => {
        const items: MailMoveTargetOption[] = folders
            .filter((f) => !(filters.folder === "custom" && f.seq === filters.mailFolderSeq))
            .map((f) => ({
                key: `f${f.seq}`,
                label: f.scope === "shared" ? t("sharedSuffix", { name: f.name }) : f.name,
                target: { folder: "custom", mail_folder_seq: f.seq },
                folder: f,
            }));
        if (filters.folder !== "inbox") items.push({ key: "inbox", label: t("folderInbox"), target: { folder: "inbox" } });
        if (filters.folder !== "spam") items.push({ key: "spam", label: t("folderSpam"), target: { folder: "spam" } });
        if (filters.folder !== "trash") items.push({ key: "trash", label: t("folderTrash"), target: { folder: "trash" } });
        return items;
    }, [folders, filters.folder, filters.mailFolderSeq]);
    /**
     * 줄 앞 손잡이로 메일을 끌어 사이드바 메일함에 놓기(0.4.92, 2026-11-18 사용자 지시 "이메일도 끌어서 폴더에 담을 수 있어야") — 넓은 화면 표만(폰 카드 목록은 끌지 않는다).
     * 받는 자리는 우클릭 "이동 ▸" 과 같은 목록(moveTargets)이고, 이동 메뉴가 없는 임시보관 · 예약편지함에서는 끌지 않는다.
     * 중요편지함에 놓으면 별표를 단다 — 우클릭 "별표" 가 숨는 곳(휴지통 · 스팸)과 이미 별표만 보는 곳에서는 받지 않는다.
     * 체크한 메일 하나를 끌면 체크한 메일 모두 — 표의 여러 줄 고르기(multiSelect)를 체크와 한 벌로 묶어 두어 표가 "1,2,3" 으로 잇는다.
     */
    const rowDrag = useMemo(
        () =>
            isDraftFolder
                ? undefined
                : {
                      type: MAIL_DRAG_TYPE,
                      getData: (row: MailMessageListItem) => String(row.seq),
                      onStart: () =>
                          beginMailDrag({
                              accepts: mailDropAccepts(
                                  moveTargets.map((item) => item.target),
                                  !isTrashFolder && !isSpamFolder && !filters.starredOnly && filters.folder !== "starred"
                              ),
                              drop: (seqs, target) =>
                                  target.folder === "starred" ? applyToSeqs(seqs, "star") : applyToSeqs(seqs, "move", target),
                          }),
                      onEnd: endMailDrag,
                  },
        [isDraftFolder, isTrashFolder, isSpamFolder, filters.starredOnly, filters.folder, moveTargets, applyToSeqs]
    );
    /** 이 메일을 힌트로 규칙 폼을 연다(우클릭 "규칙 만들기"·상세 ⋮ "규칙 만들기" 공용). */
    const openRuleFromMessage = useCallback((row: MailMessageListItem) => {
        requestMailRuleForm(null, {
                // 조건은 비워 두고, [조건 추가]에서 보낸 사람/제목을 고르면 이 메일의 값이 채워진다
                hints: {
                    from_address: row.from_address ?? "",
                    from_name: row.from_name ?? "",
                    subject: row.subject ?? "",
                    // 받는 사람 = 첫 수신자의 주소("이름 <주소>, …" 요약에서 추출)
                    to: (() => {
                        const first = (row.to_summary ?? "").split(",")[0]?.trim() ?? "";
                        return /<([^>]+)>/.exec(first)?.[1]?.trim() ?? first;
                    })(),
                },
                name: row.from_address ? t("ruleNameFromSender", { sender: row.from_name || row.from_address }) : "",
                conditions: [],
                // 공용 메일 계정에 온 메일이면 그 계정의 공용 규칙으로 시작한다(0.4.123) — 그 메일은 공용 규칙만 걸린다.
                mail_account_seq: allAccounts.find((a) => a.seq === row.mail_account_seq && a.scope === "shared")?.seq ?? 0,
        });
    }, [allAccounts]);
    // ── 색상 라벨 달기 ─────────────────────────────────────────────
    // 머리 [라벨] 메뉴의 대상 = 체크한 메일. "새 라벨 만들기" 로 만든 라벨은 그때 대상 메일에 바로 단다(지메일과 같다).
    const [labelMenuAnchor, setLabelMenuAnchor] = useState<HTMLElement | null>(null);
    // 행의 라벨 단추로 연 메뉴(0.3.159) — 그 한 통만 대상이다(체크와 무관).
    // 행 단추는 메뉴를 여는 순간 목록이 다시 그려지며 갈아끼워진다 — 단추 대신 누른 때의 단추 아래 좌표를 쥔다.
    const [rowLabelMenu, setRowLabelMenu] = useState<{ position: { top: number; left: number }; row: MailMessageListItem } | null>(null);
    // scope — 새 라벨을 만들 묶음(공용 메일함 seq, 0 = 개인).
    const [labelForm, setLabelForm] = useState<{ applyTo: number[]; scope: number } | null>(null);
    // 라벨 탭 우클릭 = 그 라벨 수정 창(0.4.111 — 2026-11-27 사용자 지시 "라벨 탭 우클릭하면 라벨 편집되게").
    const [editingLabel, setEditingLabel] = useState<MailLabel | null>(null);
    const toggleLabel = useCallback(
        (seqs: number[], label: MailLabel, add: boolean) =>
            void state.actions.applyLabels(seqs, add ? [label.seq] : [], add ? [] : [label.seq]),
        [state.actions]
    );
    /** 라벨 하위 메뉴(우클릭) — 그 메일에 단 라벨은 체크, 누르면 달거나 뗀다. 맨 아래 "새 라벨 만들기". */
    const labelContextChildren = useCallback(
        (row: MailMessageListItem): ContextMenuItem<MailMessageListItem>[] => [
            ...labelsForRow(row).map((label, _index, list) => {
                const on = asMenuRows([row], list, allLabels)[0].label_seqs.includes(label.seq);
                return {
                    label: label.name,
                    icon: <LabelCheckIcon state={on ? "all" : "none"} color={labelColor(label)} />,
                    onClick: (target: MailMessageListItem) => toggleLabel([target.seq], label, !on),
                };
            }),
            {
                label: t("createLabel"),
                icon: <AddIcon fontSize="small" />,
                dividerBefore: labelsForRow(row).length > 0,
                onClick: (target: MailMessageListItem) => setLabelForm({ applyTo: [target.seq], scope: labelScopeOf(allAccounts, target.mail_account_seq) }),
            },
        ],
        [labelsForRow, toggleLabel, allAccounts, allLabels]
    );
    const contextMenuItems = useMemo<ContextMenuItem<MailMessageListItem>[]>(
        () => [
            {
                label: t("open"),
                icon: <DraftsOutlinedIcon fontSize="small" />,
                onClick: (row) => void state.actions.selectMessage(row.seq),
            },
            // 새 창으로 열기(0.4.80, 2026-11-14 사용자 지시 "열기는 있는데 새 창 열기는 없네") — 상세 머리의 같은 단추처럼 소비처가 openMessageWindow 를 줄 때만.
            {
                label: t("openInNewWindow"),
                icon: <OpenInNewOutlinedIcon fontSize="small" />,
                hidden: !muaConfig.openMessageWindow || windowMessageSeq > 0,
                onClick: (row) => void muaConfig.openMessageWindow?.(row.seq),
            },
            {
                label: t("reply"),
                icon: <ReplyArrowIcon fontSize="small" />,
                hidden: isDraftFolder,
                onClick: (row) => void composeFromSeqs([row.seq], "reply"),
            },
            {
                label: t("replyAll"),
                icon: <ReplyAllArrowIcon fontSize="small" />,
                // 참조가 없는 메일은 답장과 같으므로 숨긴다
                hidden: (row) => isDraftFolder || !row.has_cc,
                onClick: (row) => void composeFromSeqs([row.seq], "replyAll"),
            },
            {
                label: t("forward"),
                icon: <ForwardArrowIcon fontSize="small" />,
                hidden: isDraftFolder,
                onClick: (row) => void composeFromSeqs([row.seq], "forward"),
            },
            {
                label: (row) => (row.is_read ? t("markUnread") : t("markRead")),
                icon: <MarkEmailUnreadOutlinedIcon fontSize="small" />,
                dividerBefore: true,
                hidden: isTrashFolder || isSpamFolder,
                onClick: (row) => rowAction(row, row.is_read ? "unread" : "read"),
            },
            {
                label: (row) => (row.is_starred ? t("unstar") : t("star")),
                icon: <StarRoundedIcon fontSize="small" />,
                hidden: isTrashFolder || isSpamFolder,
                onClick: (row) => rowAction(row, row.is_starred ? "unstar" : "star"),
            },
            {
                label: t("move"),
                icon: <DriveFileMoveOutlinedIcon fontSize="small" />,
                dividerBefore: true,
                hidden: isDraftFolder,
                onClick: () => undefined,
                children: moveTargets.map((t) => ({
                    label: t.label,
                    icon:
                        t.target.folder === "custom" ? (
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
                        ),
                    // "이동"으로 스팸함/휴지통에 넣을 땐 확인하지 않는다
                    onClick: (row) => rowAction(row, "move", t.target),
                })),
            },
            {
                label: t("label"),
                icon: <LabelOutlinedIcon fontSize="small" />,
                hidden: !labelsEnabled,
                onClick: () => undefined,
                children: labelContextChildren,
            },
            {
                label: t("createRule"),
                icon: <RuleOutlinedIcon fontSize="small" />,
                hidden: isDraftFolder,
                onClick: (row) => openRuleFromMessage(row),
            },
            {
                label: t("reportSpam"),
                icon: <ReportGmailerrorredOutlinedIcon fontSize="small" />,
                dividerBefore: true,
                hidden: filters.folder !== "inbox",
                onClick: (row) =>
                    setRowConfirm({ row, kind: "spam", anchor: rowContextMenu.anchor ?? { top: 0, left: 0 } }),
            },
            {
                label: t("notSpam"),
                icon: <RestoreFromTrashOutlinedIcon fontSize="small" />,
                dividerBefore: true,
                hidden: !isSpamFolder,
                onClick: (row) => rowAction(row, "restore"),
            },
            {
                label: t("restore"),
                icon: <RestoreFromTrashOutlinedIcon fontSize="small" />,
                dividerBefore: true,
                hidden: !isTrashFolder,
                onClick: (row) => rowAction(row, "restore"),
            },
            {
                label: t("delete"),
                icon: <TrashIcon fontSize="small" />,
                dividerBefore: filters.folder !== "inbox" && !isSpamFolder,
                hidden: isTrashFolder,
                onClick: (row) =>
                    setRowConfirm({ row, kind: "trash", anchor: rowContextMenu.anchor ?? { top: 0, left: 0 } }),
            },
            {
                label: t("deleteForever"),
                icon: <TrashIcon fontSize="small" />,
                hidden: !isTrashFolder,
                onClick: (row) =>
                    ConfirmDialog({
                        title: t("deleteForever"),
                        message: t("deleteForeverConfirm"),
                        onConfirm: () => rowAction(row, "delete"),
                    }),
            },
        ],
        [
            state.actions,
            composeFromSeqs,
            rowAction,
            isDraftFolder,
            isTrashFolder,
            isSpamFolder,
            filters.folder,
            moveTargets,
            rowContextMenu.anchor,
            labelsEnabled,
            labelContextChildren,
            muaConfig.openMessageWindow,
            windowMessageSeq,
        ]
    );
    // 데스크탑: 항상 보이는 툴바(선택 없으면 비활성) — 헤더 필터 영역. 모바일: 선택 중일 때만 아이콘 바.
    const bulkBar =
        !isMobile || checkedSeqs.size > 0 ? (
            <MailBulkActionBar
                count={checkedCount}
                folder={isDraftFolder ? "draft" : filters.folder}
                compact={isMobile}
                onAction={runBulkAction}
                replyEnabled={replyTargetSeq > 0 && !isDraftFolder}
                // 상세가 열린 대상은 참조 유무를 바로 알고, 체크만 한 행은 상세를 받은 뒤 검증한다.
                replyAllEnabled={
                    replyTargetSeq > 0 &&
                    !isDraftFolder &&
                    (detail?.seq === replyTargetSeq ? detail.cc.length > 0 : true)
                }
                forwardEnabled={forwardTargetSeqs.length > 0 && !isDraftFolder}
                canMarkRead={checkedRows.some((row) => !row.is_read)}
                canMarkUnread={checkedRows.some((row) => row.is_read)}
                onReply={(mode) => void handleToolbarReply(mode)}
                onLabel={labelsEnabled ? (anchorEl) => setLabelMenuAnchor(anchorEl) : undefined}
            />
        ) : null;

    // 보기 타입(데스크탑) — 분할화면(오른쪽 패널) / 목록형(드로어). 브라우저별 기억. 고른 적이 없으면 분할(0.4.71 — 그 전에는 목록형).
    const [viewMode, setViewMode] = useState<MailViewMode>(() => {
        try {
            return window.localStorage.getItem(VIEW_MODE_STORAGE_KEY) === "list" ? "list" : "split";
        } catch {
            return "split";
        }
    });
    // 계정에 저장된 보기 타입을 받아 적용한다(로컬 값은 첫 그림용).
    useEffect(() => {
        if (!logined || isMobile) return;
        let cancelled = false;
        // 진입 묶음이 실어 온 설정이 있으면 그것을 쓴다(0.4.84).
        const fromEntry = takeMailScreenEntry("preferences");
        void (fromEntry ?? Promise.resolve(undefined))
            .then(async (prefs) => prefs ?? unwrap(await mailApi.getPreferences(), ""))
            .then((prefs) => {
                if (cancelled || !prefs) return;
                const mode = prefs.view_mode === "split" ? "split" : "list";
                setViewMode(mode);
                state.setValue("lastAccountSeq", Number(prefs.last_account_seq ?? 0) || 0);
                try {
                    window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
                } catch {
                    // 무시
                }
            })
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, [logined, isMobile]);
    const handleViewModeChange = useCallback((mode: MailViewMode) => {
        setViewMode(mode);
        try {
            window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
        } catch {
            // 저장 실패는 무시(세션 동안만 유지)
        }
        // 계정에도 저장(다른 브라우저에서도 같은 보기 타입)
        void mailApi.updatePreferences({ view_mode: mode }).catch(() => undefined);
    }, []);
    const isSplit = !isMobile && viewMode === "split";
    // 휴지통 · 스팸함 비우기(2026-10-27) — 보던 계정이 있으면 그 계정만. 영구 삭제라 한 번 묻는다.
    const handleEmptySpecial = useCallback(() => {
        const folder = filters.folder === "trash" ? "trash" : "spam";
        ConfirmDialog({
            title: folder === "trash" ? t("emptyTrash") : t("emptySpam"),
            message: t(folder === "trash" ? "emptyTrashConfirm" : "emptySpamConfirm", { count: total }),
            onConfirm: () =>
                void mailApi
                    .emptySpecialFolder(folder, filters.mailAccountSeq)
                    .then((res) => {
                        if (res && res.ok === false) throw new Error(res.error || t("emptyFailed"));
                        state.actions.clearSelection();
                        refreshList();
                        void state.actions.loadCounts();
                    })
                    .catch((error) => ErrorAlert({ message: error instanceof Error ? error.message : t("emptyFailed") })),
        });
    }, [filters.folder, filters.mailAccountSeq, total, state.actions, refreshList]);

    const headerActions = (
        <MailHeaderActions
            accounts={accounts}
            viewMode={isMobile ? undefined : viewMode}
            onViewModeChange={isMobile ? undefined : handleViewModeChange}
            syncing={syncing}
            onSync={() => void state.actions.syncNow(filters.mailAccountSeq).then(() => refreshList())}
            onOpenSettings={handleManageAccounts}
            emptyAction={
                isTrashFolder || isSpamFolder
                    ? { label: isTrashFolder ? t("emptyTrash") : t("emptySpam"), onClick: handleEmptySpecial, disabled: total === 0 }
                    : undefined
            }
        />
    );

    const headerConfig = useHeaderConfig({
        controller,
        isMobile,
        // 모바일은 헤더가 검색 오버레이라 새 메일은 우하단 FAB, 동기화/설정은 목록 위 툴바가 맡는다.
        // 넓은 화면의 [새 메일] 단추는 기본으로 뺐다(0.4.70, 업무함 사용자 지시 "헤더에 버튼이 중복") — 앱 사이드바 머리 판의 [새 메일]이 맡는다
        // (requestMailCompose — 작성 창은 MailManageHost 가 그린다). 사이드바에 새 메일이 없는 앱(코드샵)은 config.desktop.composeButton 으로 켠다(0.4.96).
        left:
            !isMobile && muaConfig.desktop?.composeButton ? (
                <Button
                    variant="contained"
                    color="primary"
                    startIcon={<EditOutlinedIcon />}
                    onClick={handleCompose}
                    disabled={accounts.length === 0}
                >
                    {t("compose")}
                </Button>
            ) : undefined,
        toolbar: isMobile ? undefined : bulkBar,
        right: isMobile ? undefined : headerActions,
    });

    /** 받은편지함 검색 결과 줄이 든 사용자 메일함 이름(0.4.131) — 서버가 사용자 메일함으로 옮긴 받은 메일까지 찾는다. 받은편지함 줄 · 다른 목록은 null. */
    const folderNameOf = useMemo(
        () =>
            filters.search && filters.folder === "inbox"
                ? (row: MailMessageListItem) => (row.folder === "custom" ? allFolders.find((f) => f.seq === row.mail_folder_seq)?.name ?? null : null)
                : undefined,
        [filters.search, filters.folder, allFolders]
    );
    const columns = useMemo(
        () =>
            getMailColumns(
                handleToggleStar,
                {
                    checked: checkedSeqs,
                    allChecked,
                    someChecked,
                    onToggle: toggleChecked,
                    onToggleAll: toggleAllChecked,
                },
                filters.search,
                // 분할형에서 상세가 열려 목록이 좁아지면 미리보기를 숨겨 제목이 잘 보이게 한다
                !(isSplit && (Boolean(detail) || loadingDetail)),
                allLabels,
                labelsEnabled
                    ? (row, anchorEl) => {
                          const rect = anchorEl.getBoundingClientRect();
                          setRowLabelMenu({ position: { top: rect.bottom, left: rect.left }, row });
                      }
                    : undefined,
                filters.folder === "sent" || isDraftFolder,
                {
                    value: { from: filters.dateFrom ?? "", to: filters.dateTo ?? "" },
                    onChange: (range) => state.actions.setFilters({ dateFrom: range.from, dateTo: range.to }),
                },
                // 받은편지함 검색은 사용자 메일함으로 옮긴 메일까지 찾는다 — 그 줄에 메일함 이름을 단다.
                folderNameOf
            ),
        [
            filters.dateFrom,
            filters.dateTo,
            folderNameOf,
            state.actions,
            isDraftFolder,
            filters.folder,
            handleToggleStar,
            checkedSeqs,
            allChecked,
            someChecked,
            toggleChecked,
            toggleAllChecked,
            filters.search,
            isSplit,
            detail,
            loadingDetail,
            allLabels,
            labelsEnabled,
        ]
    );
    const hasMore = messages.length < total;

    // 무한 스크롤 — 데스크탑은 vdt onLoadMore, 모바일은 하단 sentinel. 진행 중 중복 호출을 막는다.
    const [loadingMore, setLoadingMore] = useState(false);
    const loadingMoreRef = useRef(false);
    const handleLoadMore = useCallback(() => {
        // 진단 로그(무한 스크롤이 안 이어질 때 원인 확인용) — 호출 자체가 없으면 끝 감지가 안 온 것이다.
        console.log("[mua:loadMore] requested", {
            hasMore,
            loadingList,
            inFlight: loadingMoreRef.current,
        });
        if (!hasMore || loadingList || loadingMoreRef.current) return;
        loadingMoreRef.current = true;
        setLoadingMore(true);
        void state.actions.loadMessages({ append: true, silent: true }).finally(() => {
            loadingMoreRef.current = false;
            setLoadingMore(false);
            console.log("[mua:loadMore] done", {
                messages: (state.getValue("messages") as MailMessageListItem[]).length,
                total: state.getValue("total"),
                page: state.getValue("page"),
            });
        });
    }, [hasMore, loadingList, state]);
    // 데스크탑 폴백 — vdt(react-virtuoso) 의 endReached 가 오지 않는 경우를 대비해 표 스크롤러의 scroll 이벤트로도 감지한다.
    const tableWrapRef = useRef<HTMLDivElement | null>(null);
    /**
     * 분할 보기는 남은 화면 높이에 맞춘다(2026-10-16) — 앱의 본문 스크롤러는 높이를 정해 주지 않아 "height:100%" 가 내용 높이로 풀렸고,
     * 긴 메일을 열면 목록·상세가 한 덩어리로 늘어나 본문 스크롤러가 통째로 스크롤됐다(제목·단추줄까지 위로 밀려났다).
     * 높이를 정해 주면 목록은 표 스크롤러가, 상세는 상세 패널의 본문 영역이 각자 스크롤한다.
     */
    const [splitHeight, setSplitHeight] = useState<number | null>(null);
    const desktopFlatRef = useRef(false);
    desktopFlatRef.current = Boolean(muaConfig.desktop?.flat) && !isMobile;
    useEffect(() => {
        const wrap = tableWrapRef.current;
        if (!isSplit || !wrap) {
            setSplitHeight(null);
            return;
        }
        // 가장 가까운 세로 스크롤 조상 = 앱 본문 스크롤러(없으면 창).
        let parent: HTMLElement | null = wrap.parentElement;
        while (parent && !/(auto|scroll)/.test(getComputedStyle(parent).overflowY)) parent = parent.parentElement;
        const measure = () => {
            const top = wrap.getBoundingClientRect().top;
            const viewBottom = parent ? parent.getBoundingClientRect().top + parent.clientHeight : window.innerHeight;
            // 아래 여백은 본문 위아래 여백과 같게(24px) 둔다 — 붙이면 상세 패널 그림자가 잘린다.
            // 평평하게(flat)는 본문 여백 · 그림자가 없어 아래 끝까지 붙인다(2026-11-28 사용자 지적 "하단에 여백").
            setSplitHeight(Math.max(360, Math.floor(viewBottom - top - (desktopFlatRef.current ? 0 : 24))));
        };
        measure();
        const observer = new ResizeObserver(measure);
        if (parent) observer.observe(parent);
        window.addEventListener("resize", measure);
        return () => {
            observer.disconnect();
            window.removeEventListener("resize", measure);
        };
    }, [isSplit]);
    useEffect(() => {
        if (isMobile || !hasMore) return;
        const wrap = tableWrapRef.current;
        if (!wrap) return;
        const scroller =
            wrap.querySelector<HTMLElement>('[data-virtuoso-scroller="true"]') ??
            wrap.querySelector<HTMLElement>(".list-layout-left, .overlay-scrollbar-container");
        if (!scroller) {
            console.log("[mua:loadMore] scroller not found (fallback off)");
            return;
        }
        const onScroll = () => {
            const remain = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
            if (remain < 300) handleLoadMore();
        };
        scroller.addEventListener("scroll", onScroll, { passive: true });
        return () => scroller.removeEventListener("scroll", onScroll);
    }, [isMobile, hasMore, handleLoadMore, messages.length]);
    const sentinelRef = useRef<HTMLDivElement | null>(null);
    useEffect(() => {
        const el = sentinelRef.current;
        if (!el || !isMobile || !hasMore) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) handleLoadMore();
            },
            { root: findScrollParent(el), rootMargin: "320px" }
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, [isMobile, hasMore, handleLoadMore, messages.length]);

    // 메일 창이면 뜨자마자 그 메일을 연다(목록에 없어도 번호로 읽는다).
    useEffect(() => {
        if (windowMessageSeq > 0) void state.actions.selectMessage(windowMessageSeq);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [windowMessageSeq]);
    // 메일 창 제목은 메일 제목으로(작업 표시줄에서 어느 창인지 보이게).
    const windowTitle = windowMessageSeq > 0 ? String(detail?.subject ?? "") : "";
    useEffect(() => {
        if (windowTitle) document.title = windowTitle;
    }, [windowTitle]);

    const detailPanel = (
        <MessageDetailPanel
            detail={detail}
            loading={loadingDetail}
            // 모바일은 mfd 상세 다이얼로그의 ← 가 닫기를 맡고, 본문 스크롤도 다이얼로그가 소유한다.
            embedded={isMobile}
            // 같은 대화의 메일들(2026-10-20) — 띠에서 고르면 그 메일을 연다(대화는 그대로 둔다).
            thread={thread}
            onSelectThreadMessage={(seq) => void state.actions.selectMessage(seq)}
            // 상세의 라벨 단추 — 목록 행 단추와 같은 메뉴(달기·떼기·새 라벨·관리)를 그 메일 하나에 띄운다.
            labels={labelsEnabled ? allLabels : undefined}
            onOpenLabelMenu={labelsEnabled ? (position) => detail && setRowLabelMenu({ position, row: detail }) : undefined}
            onClose={() => (windowMessageSeq > 0 ? window.close() : state.actions.clearSelection())}
            hideClose={windowMessageSeq > 0 && muaConfig.hideWindowClose === true}
            // 새 창으로 열기(0.4.12) — 소비처가 openMessageWindow 를 줄 때만, 메일 창 안에서는 숨긴다. 열면 이 상세는 닫는다.
            onOpenWindow={
                muaConfig.openMessageWindow && windowMessageSeq === 0 && detail
                    ? () => {
                          if (muaConfig.openMessageWindow?.(detail.seq) !== false) state.actions.clearSelection();
                      }
                    : undefined
            }
            onReply={(mode) => detail && compose.form.actions.openFromMessage(detail, mode, detailAccount)}
            onEditDraft={() => detail && compose.form.actions.openDraft(detail)}
            onComposeTo={handleComposeTo}
            trustedSender={trustedSender}
            onAddContact={canAddContact ? (address, name) => void handleAddContact(address, name) : undefined}
            onToggleStar={() =>
                detail && void state.actions.applyMessageAction([detail.seq], detail.is_starred ? "unstar" : "star")
            }
            onMarkUnread={() =>
                detail &&
                void state.actions.applyMessageAction([detail.seq], "unread").then(() => {
                    state.actions.clearSelection();
                    void state.actions.loadCounts();
                })
            }
            onTrash={() => detail && handleTrash(detail.seq)}
            // ⋮ 메뉴의 이동/규칙 만들기 — 우클릭 메뉴와 같은 대상·프리필을 쓴다.
            moveTargets={moveTargets}
            onMove={(target) => detail && rowAction(detail, "move", target)}
            onCreateRule={() => detail && openRuleFromMessage(detail)}
            // 번역본 보기/원문 보기 전환을 목록 행 제목에 반영한다.
            onTranslationShownChange={(shown, subject) =>
                detail && state.actions.setTranslatedSubject(detail.seq, shown ? subject : null)
            }
            onSpam={() =>
                detail &&
                void state.actions.applyMessageAction([detail.seq], "spam").then(() => state.actions.loadCounts())
            }
            onRestore={() =>
                detail &&
                void state.actions.applyMessageAction([detail.seq], "restore").then(() => state.actions.loadCounts())
            }
            // 확인은 상세 패널의 팝퍼가 맡는다(여기서 ConfirmDialog 를 또 띄우지 않는다).
            onDeleteForever={() =>
                detail &&
                void state.actions.applyMessageAction([detail.seq], "delete").then(() => state.actions.loadCounts())
            }
        />
    );

    const emptyMessage = error
        ? error
        : accounts.length === 0
          ? t("noAccounts")
          : t("noMail");

    // 공용 다이얼로그(작성 + 관리 UI) — 데스크탑·모바일 공통.
    // 관리 UI(관리 다이얼로그·계정 폼·규칙 폼)는 앱이 자기 레이아웃에 호스트를 뒀으면(appHostsMailManage) 여기서
    // 그리지 않는다 — 둘 다 그리면 열기 요청을 양쪽이 소비해 두 개가 뜬다.
    const dialogs = (
        <>
            {!appHostsMailManage && <MailManageHost />}
            {labelsEnabled ? (
                <>
                    <MailLabelMenu
                        anchorEl={labelMenuAnchor}
                        onClose={() => setLabelMenuAnchor(null)}
                        labels={menuLabels}
                        states={labelCheckStates(asMenuRows(checkedRows, menuLabels, allLabels), menuLabels)}
                        onToggle={(label, add) => toggleLabel(checkedRows.map((row) => row.seq), label, add)}
                        onCreate={() => setLabelForm({ applyTo: checkedRows.map((row) => row.seq), scope: labelScope })}
                        onManage={() => requestMailManage("labels")}
                    />
                    <MailLabelMenu
                        anchorPosition={rowLabelMenu?.position ?? null}
                        onClose={() => setRowLabelMenu(null)}
                        // 그 메일의 메일함 묶음 — 공용 메일이면 그 공용 라벨.
                        labels={rowLabelMenu ? labelsForRow(rowLabelMenu.row) : labels}
                        // 메뉴가 떠 있는 동안 단 라벨이 바뀌면 체크도 따라가게 — 목록의 지금 행에서 읽는다.
                        states={labelCheckStates(
                            asMenuRows(
                                rowLabelMenu ? [messages.find((m) => m.seq === rowLabelMenu.row.seq) ?? rowLabelMenu.row] : [],
                                rowLabelMenu ? labelsForRow(rowLabelMenu.row) : labels,
                                allLabels
                            ),
                            rowLabelMenu ? labelsForRow(rowLabelMenu.row) : labels
                        )}
                        onToggle={(label, add) => rowLabelMenu && toggleLabel([rowLabelMenu.row.seq], label, add)}
                        onCreate={() => {
                            if (rowLabelMenu) setLabelForm({ applyTo: [rowLabelMenu.row.seq], scope: labelScopeOf(allAccounts, rowLabelMenu.row.mail_account_seq) });
                            setRowLabelMenu(null);
                        }}
                        onManage={() => requestMailManage("labels")}
                    />
                    <MailLabelFormDialog
                        open={Boolean(editingLabel)}
                        label={editingLabel}
                        onClose={() => setEditingLabel(null)}
                        onSaved={() => void state.actions.loadLabels()}
                        onDeleted={() => void state.actions.loadLabels()}
                    />
                    <MailLabelFormDialog
                        open={Boolean(labelForm)}
                        mailAccountSeq={labelForm?.scope ?? 0}
                        onClose={() => setLabelForm(null)}
                        onSaved={(label) => {
                            const applyTo = labelForm?.applyTo ?? [];
                            void state.actions.loadLabels().then(() => {
                                if (applyTo.length > 0) void state.actions.applyLabels(applyTo, [label.seq], []);
                            });
                        }}
                    />
                </>
            ) : null}
            <ConfirmActionPopper
                open={Boolean(rowConfirm)}
                anchorEl={rowConfirmAnchor}
                placement="bottom-start"
                zIndex={1400}
                title={rowConfirm?.kind === "spam" ? t("reportSpamConfirm") : t("deleteConfirm")}
                confirmText={rowConfirm?.kind === "spam" ? t("reportSpam") : t("delete")}
                cancelText={t("cancel")}
                onCancel={() => setRowConfirm(null)}
                onConfirm={() => {
                    const target = rowConfirm;
                    setRowConfirm(null);
                    if (target) rowAction(target.row, target.kind);
                }}
            />
        </>
    );

    // ── 모바일: 카드 목록 + 상세(mfd 슬라이드) + 새 메일 FAB ─────────────────────────────
    // 메일 창(0.4.12, 2026-10-28) — 소비처가 windowMessageSeq 를 주면 그 메일 하나만 창 가득 그린다(목록 · 사이드바 없음).
    // 메일을 따로 띄워 두고 다른 화면(업무 쓰기 등)을 보려는 것이다. X 는 창을 닫는다. 답장 · 전달 창 등 대화상자는 그대로 이 창에서 뜬다.
    if (windowMessageSeq > 0) {
        return (
            <Portal>
                <Box data-mua-message-window="" sx={{ position: "fixed", inset: 0, bgcolor: "background.paper", display: "flex", flexDirection: "column" }}>
                    {detailPanel}
                </Box>
                {dialogs}
            </Portal>
        );
    }

    if (isMobile) {
        const scopeAccount = accounts.find((a) => a.seq === filters.mailAccountSeq);
        const scopeLabel = scopeAccount ? scopeAccount.name || scopeAccount.email : t("allAccounts");
        const unreadCount = filters.folder === "inbox" ? counts.inbox_unread : 0;
        // 앱이 모바일 목록 래퍼를 주입하지 않았으면 머리(검색·필터 상자)를 그리지 않고 탭 + 접히는 검색칸을 쓴다.
        const inlineMobileTop = !mobileConfig?.CardListLayout;
        // 화면 끝까지 쓰는 띠 모양(2026-10-12) — 탭 띠를 쓰는 페이지 모드에서만. 계정 줄은 탭에 붙은 흰 띠가 되고, 목록은 그 아래 간격을 두고 화면 폭을 다 쓴다.
        // 다이얼로그 안(서브페이지)은 좌우 여백을 다이얼로그가 주므로 카드 모양 그대로다.
        const edgeBleed = inlineMobileTop && !(isEmbedded && !isInline) ? 16 : 0;
        // 하단 탭(페이지 모드) 메일은 자기 스크롤 가상 목록(0.3.168) — 앱이 mobile.ownScroll 을 줬고 목록 래퍼를 주입하지 않았을 때만
        const mobileOwnScroll = isInline && inlineMobileTop ? mobileConfig?.ownScroll : undefined;
        // 목록 위 — 갈래 탭 · 접히는 검색칸 · 계정 줄(툴바). 자기 스크롤 목록은 탭을 덮개로 · 계정 줄을 목록 첫 줄로(0.3.174), 예전 목록은 목록 위에 그대로 그린다
        const mobileTabs = (
            <>
                        {/* 갈래 탭 + 접히는 검색칸(0.3.130) — 앱이 목록 래퍼를 주입하지 않았을 때만. 주입한 앱은 앱바의 검색 오버레이를 쓴다. */}
                        {inlineMobileTop && (
                            <MailMobileTop
                                scope={
                                    filters.labelSeq > 0 && tabLabels.some((l) => l.seq === filters.labelSeq)
                                        ? "label"
                                        : filters.unreadOnly
                                          ? "unread"
                                          : filters.starredOnly
                                            ? "starred"
                                            : "all"
                                }
                                onScopeChange={(scope) => state.actions.setFilters({ unreadOnly: scope === "unread", starredOnly: scope === "starred", labelSeq: 0 })}
                                labels={labelsEnabled ? tabLabels : undefined}
                                labelSeq={filters.labelSeq}
                                onLabelChange={(labelSeq) => state.actions.setFilters({ unreadOnly: false, starredOnly: false, ...pickLabelTab(labelSeq) })}
                                onManageLabels={() => requestMailManage("labels")}
                                unreadCount={unreadCount}
                                searchOpen={searchOverlayOpen}
                                search={filters.search}
                                onSearch={(keyword) => state.actions.setFilters({ search: keyword })}
                            />
                        )}
            </>
        );
        const mobileToolbar = (
            <>
                        {/* 툴바 — 현재 계정 범위(+받은편지함 미읽음) · 동기화 · 계정 관리 */}
                        <Box
                            sx={{
                                display: "flex",
                                alignItems: "center",
                                gap: 1,
                                px: 0.5,
                                minWidth: 0,
                                // 띠 모양 — 계정 줄을 탭에 붙은 흰 띠로 세운다.
                                // 좌우는 아래 메일 줄에 맞춘다(0.3.148): 왼쪽 4px + 체크박스 들임 4px = 메일 줄의 띠 4px + 여백 4px 이라 체크박스가 같은 세로줄에 서고,
                                // 오른쪽 6px + 단추 안쪽 여백 8px = 메일 줄의 오른쪽 여백 14px 이라 톱니가 시각 칸의 오른쪽 끝에 맞는다.
                                // 띠가 화면 끝까지 가는데 본문 여백(16px)을 또 들이니 전체 선택만 16px 안쪽에 서 있었다.
                                ...(edgeBleed ? { mx: `-${edgeBleed}px`, pl: "calc(4px + var(--mobile-edge-band-inset, 0px))", pr: "6px", py: 0.5, bgcolor: "#fff", mb: MOBILE_EDGE_GAP } : {}),
                            }}
                        >
                            {/* 전체 선택(2026-10-01) — 폰에서는 한 통씩 체크하는 길뿐이라 여러 통을 읽음·삭제하기 어려웠다.
                                카드 체크박스와 같은 크기·같은 세로줄(카드 왼쪽 띠 4px + 여백 4px 만큼 들인다). */}
                            {messages.length > 0 && (
                                <Checkbox
                                    size="medium"
                                    checked={allChecked}
                                    indeterminate={someChecked && !allChecked}
                                    onChange={toggleAllChecked}
                                    sx={{ p: 0.75, ml: 0.5, flexShrink: 0 }}
                                    inputProps={{ "aria-label": t("selectAll") }}
                                />
                            )}
                            {bulkBar ? (
                                <>
                                    {/* 고른 수 — 아이콘만 있는 바가 무엇을 대상으로 하는지 보인다. */}
                                    <Typography sx={{ flexShrink: 0, fontSize: mfs(15), color: "#475569", fontWeight: 600 }}>
                                        {t("selectedCount", { count: checkedCount })}
                                    </Typography>
                                    <Box sx={{ flex: 1, minWidth: 0, display: "flex", justifyContent: "flex-end" }}>{bulkBar}</Box>
                                </>
                            ) : (
                                <>
                                    <Typography
                                        noWrap
                                        sx={{
                                            flex: 1,
                                            minWidth: 0,
                                            fontSize: mfs(15),
                                            color: "#475569",
                                            fontWeight: 600,
                                        }}
                                    >
                                        {/* 체크박스 바로 옆 글자는 그 체크박스의 이름으로 읽힌다(0.3.128) — 계정 범위("전체 계정")를 두니 "전체 선택" 이 아니라
                                            계정을 고르는 칸처럼 보였다. 체크박스가 있으면 "전체 선택"(눌러도 켜진다)을 먼저 적고, 계정 범위는
                                            한 계정만 볼 때만 뒤에 붙인다. 메일이 없어 체크박스가 없을 때는 예전처럼 범위만 적는다. */}
                                        {messages.length > 0 ? (
                                            <>
                                                <Box
                                                    component="button"
                                                    type="button"
                                                    onClick={toggleAllChecked}
                                                    sx={{ p: 0, border: 0, background: "none", cursor: "pointer", font: "inherit", color: "inherit" }}
                                                >
                                                    {t("selectAll")}
                                                </Box>
                                                {scopeAccount ? ` · ${scopeLabel}` : ""}
                                            </>
                                        ) : (
                                            scopeLabel
                                        )}
                                        {/* 안 읽음 토글 글자는 탭이 없을 때만 둔다 — 탭(안 읽음 N)이 같은 일을 한다. */}
                                        {unreadCount > 0 && !inlineMobileTop && (
                                            <>
                                                {" · "}
                                                {/* 누르면 "안 읽은 메일만" 스위치와 같이 켜고 끈다(0.3.106) — 켜져 있으면 파란 글자. */}
                                                <Box
                                                    component="button"
                                                    type="button"
                                                    aria-pressed={filters.unreadOnly}
                                                    onClick={() =>
                                                        state.actions.setFilters({
                                                            unreadOnly: !filters.unreadOnly,
                                                            starredOnly: false,
                                                            labelSeq: 0,
                                                        })
                                                    }
                                                    sx={{
                                                        p: 0,
                                                        border: 0,
                                                        background: "none",
                                                        cursor: "pointer",
                                                        font: "inherit",
                                                        color: filters.unreadOnly ? "primary.main" : "inherit",
                                                    }}
                                                >
                                                    {t("unreadCount", { count: counts.inbox_unread })}
                                                </Box>
                                            </>
                                        )}
                                    </Typography>
                                    {headerActions}
                                </>
                            )}
                        </Box>
            </>
        );
        const mobileHead = (
            <>
                {mobileTabs}
                {mobileToolbar}
            </>
        );
        return (
            <>
                {mobileOwnScroll ? (
                    // 하단 탭 메일 — 자기 스크롤 가상 목록 + 1:1 머리 접기(0.3.168). 앱이 mobile.ownScroll 을 줬을 때만
                    <MailMobileOwnScroll
                        config={mobileOwnScroll}
                        // 탭 · 계정 줄(전체 선택)은 목록 첫 줄 — 메일과 함께 굴러간다(0.3.175). 고른 동안은 계정 줄이 지나가도 앱바 밑에 붙는다(일괄 작업 단추)
                        listHead={<Box sx={{ pt: 2 }}>{mobileTabs}</Box>}
                        listToolbar={mobileToolbar}
                        pinToolbar={checkedSeqs.size > 0}
                        // 당겨서 새로고침은 앱 설정(config.scrollbars) 그대로 — 업무함은 페이지 전체 새로고침(0.3.180 사용자 지정 "예전 방식 전체 새로고침").
                        // 목록만 다시 읽게 하려면 onRefresh 를 준다(0.3.176 ~ 0.3.179 에서 썼다)
                        rows={mobileRows}
                        loading={loadingList}
                        loadingMore={loadingMore}
                        hasMore={hasMore}
                        onLoadMore={handleLoadMore}
                        emptyMessage={emptyMessage}
                        onSelect={(row) => void state.actions.selectMessage(row.seq)}
                        onToggleStar={handleToggleStar}
                        checkedSeqs={checkedSeqs}
                        onToggleCheck={toggleChecked}
                        onRowContextMenu={handleCardContextMenu}
                        labels={allLabels}
                    />
                ) : (
                <MobileListShell
                    inlineTop={inlineMobileTop}
                    Layout={MobileCardListLayout}
                    header={headerConfig}
                    searchOverlayOpen={searchOverlayOpen}
                    // 서브페이지 다이얼로그 안에서는 좌우 여백·폭을 다이얼로그가 이미 준다(두 번 들어가지 않게). 페이지 모드는 페이지 여백.
                    inDialog={isEmbedded && !isInline}
                >
                    <Box sx={{ display: "flex", flexDirection: "column", gap: edgeBleed ? 0 : 1.5, minWidth: 0 }}>
                        {mobileHead}
                        <MailMobileList
                            rows={messages}
                            loading={loadingList}
                            emptyMessage={emptyMessage}
                            onSelect={(row) => void state.actions.selectMessage(row.seq)}
                            onToggleStar={handleToggleStar}
                            checkedSeqs={checkedSeqs}
                            onToggleCheck={toggleChecked}
                            onRowContextMenu={handleCardContextMenu}
                            bleed={edgeBleed}
                            labels={allLabels}
                            folderNameOf={folderNameOf}
                        />
                        {/* 무한 스크롤 sentinel — 뷰포트(또는 다이얼로그 스크롤러)에 들어오면 다음 페이지 */}
                        {loadingMore ? <MobileListLoadingMoreSpinner /> : null}
                        {hasMore ? <Box ref={sentinelRef} sx={{ height: 1 }} /> : null}
                    </Box>
                </MobileListShell>
                )}
                {/* 새 메일 — 업무함 새 업무 FAB 와 같은 자리(우·하단 24). 다이얼로그(portal) 안에서는 하단 바 변수가 0 이라
                    바가 있는 라우트 화면에서만 그 높이만큼 올라간다. 계정이 없으면 계정 등록 창이 열린다(handleCompose). */}
                <Fab
                    color="primary"
                    aria-label={t("compose")}
                    onClick={handleCompose}
                    sx={{
                        position: "fixed",
                        right: 24,
                        bottom: "calc(24px + var(--mobile-bottom-nav, 0px))",
                        zIndex: 40,
                    }}
                >
                    <AddIcon />
                </Fab>
                {/* 상세 — 서브페이지 위에 한 겹 더 뜨는 mfd 슬라이드(뒤로가기 한 번에 상세만 닫힌다). */}
                <MobileDetailDialog
                    modalId="mail-message-detail"
                    open={Boolean(detail) || loadingDetail}
                    title={
                        (detail?.folder ?? filters.folder) === "custom"
                            ? (currentUserFolder?.name ?? t("mailbox"))
                            : MAIL_FOLDER_LABELS[(detail?.folder as MailListFolder | undefined) ?? filters.folder]
                    }
                    onClose={() => state.actions.clearSelection()}
                    // 바깥 카드와 그 둘레 여백을 두지 않는다(2026-10-07) — 카드 안에 본문 상자가 또 들어가 좁은 폰에서 본문 폭이 여백에 다 뺏겼다.
                    flush
                >
                    <Box sx={{ bgcolor: "#fff" }}>{detailPanel}</Box>
                </MobileDetailDialog>
                {/*
                 * 카드 길게 누르기 메뉴 — 모바일 가지에도 그려야 뜬다(2026-09-13).
                 * 0.3.94 에서 카드에 onContextMenu 를 달았지만 ContextMenu 는 아래 데스크톱 return 에만 있어,
                 * 폰에서는 상태만 열리고 메뉴가 그려지지 않았다(길게 눌러도 아무 일이 없던 원인).
                 */}
                <ContextMenu state={rowContextMenu} items={contextMenuItems} />
                {dialogs}
            </>
        );
    }

    const desktopFlat = Boolean(muaConfig.desktop?.flat) && !isMobile;
    // 표 설정 — ListLayout 이 그리는 표와 갈래 탭 아래 직접 그리는 표가 같은 값을 쓴다.
    const listTableProps = {
        // 노션풍(2026-11-03 사용자 지시 "메일 목록만 스타일이 다르니 어색하다") — 연락처 · 업무함 · 고객 목록표와 같은 모양 · 같은 줄 높이(48).
        variant: "notion" as const,
        // 평평하게(config.desktop.flat) — 표 바깥 틀 · 사방 여백 없이.
        ...(desktopFlat ? { framed: false } : {}),
        // 끝 칸(일시, 오른쪽 맞춤)이 스크롤바에 가리지 않게 스크롤바 자리를 비운다(VDT 1.11.1 scrollbarGutter, 2026-11-03 사용자 지적).
        scrollbarGutter: true,
        columns,
        data: desktopRows,
        // 받기 전 잠깐 둔 목록이면 그 줄 수로(앞 메일함의 건수가 새 메일함 건수로 보이지 않게).
        totalCount: desktopRows === messages ? total : desktopRows.length,
        getRowId: (row: MailMessageListItem) => row.seq,
        // 줄 앞 손잡이 끌기(위 rowDrag) · Ctrl(⌘) · Shift 클릭 여러 줄 고르기는 체크 칸과 한 벌이다(업무함 문자 주소록과 같다).
        rowDrag,
        multiSelect: {
            selected: messages.filter((row) => checkedSeqs.has(row.seq)).map((row) => String(row.seq)),
            onChange: (ids: string[]) => setCheckedSeqs(new Set(ids.map(Number).filter(Boolean))),
        },
        // 44(2026-11-03 사용자 지시 "row py 조금 줄이자") — 48 이면 한 화면에 들어오는 메일이 적었다. 위아래 2px 씩 줄였다.
        rowHeight: 44,
        loading: loadingList,
        selectedRowId: listSelectedSeq || null,
        selectedRowSx: { backgroundColor: "#dbeafe", boxShadow: "inset 3px 0 0 #3b82f6" },
        // 넓은 화면에서 열려 있는 메일을 다시 누르면 닫는다(0.4.26, 2026-10-30 사용자 지정) — 분할 · 드로어 모두. 폰은 누르면 늘 연다.
        onRowClick: (row: MailMessageListItem) =>
            !isMobile && row.seq === listSelectedSeq && (state.getValue("detail") || state.getValue("loadingDetail"))
                ? state.actions.clearSelection()
                : void state.actions.selectMessage(row.seq),
        emptyMessage,
        // 스크롤이 끝에 가까워지면 다음 페이지를 이어 붙인다(더 보기 버튼 없음).
        onLoadMore: hasMore
            ? () => {
                  console.log("[mua:loadMore] vdt onLoadMore");
                  handleLoadMore();
              }
            : undefined,
    };

    // 넓은 화면 목록 위 갈래 탭(전체 · 안 읽음 · 별표) — 폰 머리(MailMobileTop)와 같은 갈래 · 같은 거르기(unreadOnly · starredOnly).
    const desktopScopeTabs = Boolean(muaConfig.desktop?.scopeTabs) && !isMobile;
    // 라벨 탭은 "label:<seq>" — 라벨 목록을 받기 전(또는 지워진 라벨)이면 탭 값이 없어 MUI 가 경고하므로 전체로 둔다.
    const desktopScope =
        filters.labelSeq > 0
            ? tabLabels.some((l) => l.seq === filters.labelSeq)
                ? `label:${filters.labelSeq}`
                : "all"
            : filters.unreadOnly
              ? "unread"
              : filters.starredOnly
                ? "starred"
                : "all";
    const desktopUnread = filters.folder === "inbox" ? counts.inbox_unread : 0;
    /** 라벨 탭 하나 — 자동 분류는 갈래 아이콘 · 우클릭 고치기 없음, 사람 라벨은 꼬리표 · 우클릭으로 고치기. */
    const labelTab = (label: MailLabel) => (
        <Tab
            key={label.seq}
            value={`label:${label.seq}`}
            onContextMenu={
                isAutoLabel(label)
                    ? undefined
                    : (event) => {
                          event.preventDefault();
                          setEditingLabel(label);
                      }
            }
            label={
                <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, maxWidth: 160 }}>
                    <MailLabelMark label={label} />
                    <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {label.name}
                    </Box>
                </Box>
            }
        />
    );
    const scopeTabsPanel = desktopScopeTabs ? (
        <Box sx={{ display: "flex", flexDirection: "column", height: "100%", minHeight: 0 }}>
            {/* 탭 줄 오른쪽 끝 — 사서함 사용량 게이지(기업메일 사서함을 볼 때만, 2026-10-27). 밑줄은 줄 전체에 건다. */}
            <Box sx={{ display: "flex", alignItems: "center", borderBottom: "1px solid #e2e8f0", flexShrink: 0, minWidth: 0 }}>
            <Tabs
                value={desktopScope}
                onChange={(_event, value: string) => {
                    const labelSeq = value.startsWith("label:") ? Number(value.slice(6)) || 0 : 0;
                    state.actions.setFilters({ unreadOnly: value === "unread", starredOnly: value === "starred", ...pickLabelTab(labelSeq) });
                }}
                // 라벨이 많으면 탭 줄이 가로로 넘어간다 — 넘칠 때만 양끝에 넘김 단추가 선다.
                variant="scrollable"
                scrollButtons="auto"
                sx={{ minHeight: 44, flex: 1, minWidth: 0, "& .MuiTab-root": { minHeight: 44, fontSize: 14.5, px: 2.5 } }}
            >
                <Tab value="all" label={t("all")} />
                {/* 안 읽은 메일이 있으면 글자를 검정 · 굵게, 수는 알약으로(0.4.64) — 숫자를 글 뒤에 붙이면 다른 탭과 같은 회색 글이라 눈에 띄지 않았다.
                    알약 모양은 앱 사이드바 메일 배지와 같은 값(파랑 바탕 · 흰 글 · 높이 18 · 11px 굵게). 고른 탭이면 글자는 탭 색(파랑)을 따른다. */}
                <Tab
                    value="unread"
                    label={
                        desktopUnread > 0 ? (
                            <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                                <Box component="span" sx={{ color: desktopScope === "unread" ? "inherit" : "text.primary", fontWeight: 700 }}>
                                    {t("unread")}
                                </Box>
                                <Box
                                    component="span"
                                    aria-label={t("unreadCount", { count: desktopUnread })}
                                    sx={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        bgcolor: "primary.main",
                                        color: "#fff",
                                        borderRadius: "10px",
                                        px: "6px",
                                        minWidth: 18,
                                        height: 18,
                                        fontSize: 11,
                                        fontWeight: 700,
                                        lineHeight: "normal",
                                    }}
                                >
                                    {desktopUnread > 99 ? "99+" : desktopUnread}
                                </Box>
                            </Box>
                        ) : (
                            t("unread")
                        )
                    }
                />
                {/* 자동 분류(거래처 · 고객 · 주문, 0.4.119)는 별표 · 라벨보다 앞 — 갈래 아이콘. 서버가 세우는 것이라 우클릭 고치기는 없다. */}
                {tabLabels.filter(isAutoLabel).map(labelTab)}
                {/* 별표는 글 대신 노란 별(0.3.158) — 목록 행의 켜진 별과 같은 아이콘 · 같은 노랑이라 무엇을 거르는 탭인지 바로 보인다. */}
                <Tab
                    value="starred"
                    aria-label={t("starred")}
                    sx={{ minWidth: 56 }}
                    label={<StarRoundedIcon sx={{ fontSize: 22, color: "#f59e0b", fill: "currentColor" }} />}
                />
                {tabLabels.filter((label) => !isAutoLabel(label)).map(labelTab)}
            </Tabs>
            <MailboxUsageGauge
                accounts={allAccounts}
                mailAccountSeq={filters.mailAccountSeq}
                refreshKey={`${filters.folder}:${total}`}
                onOpenSpam={() => {
                    const path = muaConfig.folderPath?.("spam");
                    if (path) navigate(path);
                    else state.actions.setFilters({ folder: "spam", mailFolderSeq: 0 });
                }}
            />
            </Box>
            <Box sx={{ flex: 1, minHeight: 0 }}>
                <VirtualDataTable {...listTableProps} />
            </Box>
        </Box>
    ) : null;

    return (
        <Box
            ref={tableWrapRef}
            onContextMenu={handleTableContextMenu}
            sx={{ userSelect: "none", height: splitHeight ? `${splitHeight}px` : "100%", minHeight: 0 }}
        >
            <ContextMenu state={rowContextMenu} items={contextMenuItems} />
            <ListLayout
                storageKey="mail-list-layout"
                header={headerConfig}
                flat={desktopFlat}
                // 목록 위 갈래 탭(config.desktop.scopeTabs) — 표 위에 탭을 두려면 표를 직접 그려 leftPanel 로 넘긴다(ListLayout 에 표 위 자리가 없다).
                {...(desktopScopeTabs ? { leftPanel: scopeTabsPanel } : {})}
                tableProps={listTableProps}
                onEscape={() => state.actions.clearSelection()}
                // 목록 칸 최소 폭(2026-11-28) — 저장된 경계 비율이 목록을 10% 로 좁혀 두면 목록 내용에 밀려 분할 틀이 창보다 넓어지고
                // 상세 X · 머리 줄 오른쪽 단추가 화면 밖으로 나갔다(PC 앱).
                leftConfig={isSplit ? { minWidth: 360 } : undefined}
                rightConfig={
                    isSplit ? { visible: Boolean(detail) || loadingDetail, ratio: 0.5, minWidth: 420 } : undefined
                }
                rightPanel={isSplit ? detailPanel : undefined}
            />
            {/* 목록형: 상세는 오른쪽 드로어(목록을 분할하지 않는다). 닫기 = X · Esc · 바깥 클릭. */}
            <Drawer
                anchor="right"
                open={!isSplit && (Boolean(detail) || loadingDetail)}
                onClose={() => state.actions.clearSelection()}
                slotProps={{
                    paper: {
                        sx: { width: "min(850px, 50vw)", maxWidth: "50vw", display: "flex", flexDirection: "column" },
                    },
                }}
            >
                {detailPanel}
            </Drawer>
            {dialogs}
        </Box>
    );
}
