import { formDialogLocale, t } from "../../i18n";
/**
 * 사용자 메일함 목록(메일 관리 다이얼로그의 "메일함" 탭) — 행: [아이콘(클릭=아이콘/색 선택)][이름·개인/공용 칩][메일 수 · 사용량][수정·삭제].
 * MailFolderFormDialog 는 이름/아이콘/공용 여부를 받는 mfd — 관리 다이얼로그의 [+ 만들기](신규)와 행의 ✎(수정)이 같은 창을 쓴다.
 * 삭제하면 그 메일함의 메일은 받은편지함으로 돌아간다.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Box,
    Button,
    FormControlLabel,
    IconButton,
    InputAdornment,
    MenuItem,
    Stack,
    Switch,
    TextField,
    Typography,
} from "@mui/material";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteSweepOutlinedIcon from "@mui/icons-material/DeleteSweepOutlined";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import { ConfirmDialog, ErrorAlert, SuccessAlert } from "@ehfuse/alerts";
import { ClearTextField } from "@ehfuse/mui-form-controls";
import { TaskIconPickerPopover } from "@ehfuse/taskbox";
import { mailApi, unwrap } from "../../apis/mailApi";
import { FolderIcon } from "../../internal/FolderIcon";
import { TrashIcon } from "../../internal/icons";
import { Tooltip } from "../../internal/Tooltip";
import { useIsMobile } from "../../internal/useIsMobile";
import { useDialogBackClose } from "../../internal/useDialogBackClose";
import { MOBILE_FULL_WIDTH_ACTIONS_SX } from "../../internal/mobileActionsSx";
import { useMuaCurrentTeamSeq, useMuaFormDialog, useMuaTeams } from "../../MuaProvider";
import type { MailRule, MailUserFolder } from "../../models/types";
import { formatBytes } from "../../utils/format";

/** 개인/공용 사각 칩 — 공용은 어느 팀 것인지 팀명으로 보여준다(이름을 못 받으면 "공용" 폴백). */
function ScopeChip({ shared, teamName }: { shared: boolean; teamName?: string }) {
    return (
        <Box
            component="span"
            sx={{
                px: 0.75,
                py: 0.2,
                borderRadius: "4px",
                fontSize: "12.5px",
                fontWeight: 600,
                whiteSpace: "nowrap",
                color: shared ? "#1d4ed8" : "#334155",
                bgcolor: shared ? "#eff6ff" : "#f1f5f9",
            }}
        >
            {shared ? teamName || t("shared") : t("personal")}
        </Box>
    );
}

/** 아이콘 선택 버튼(클릭 → taskbox 아이콘/색 팝오버) */
function FolderIconButton({
    icon,
    color,
    shared,
    disabled,
    onChange,
}: {
    icon: string;
    color: string;
    shared: boolean;
    disabled?: boolean;
    onChange: (next: { icon?: string; color?: string }) => void;
}) {
    const [anchor, setAnchor] = useState<HTMLElement | null>(null);
    return (
        <>
            <Tooltip title={disabled ? "" : t("pickIconColor")}>
                <span>
                    <IconButton
                        disabled={disabled}
                        onClick={(e) => setAnchor(e.currentTarget)}
                        aria-label={t("pickIcon")}
                        sx={{ width: 40, height: 40 }}
                    >
                        <FolderIcon icon={icon} color={color || "#475569"} shared={shared} fontSize={24} />
                    </IconButton>
                </span>
            </Tooltip>
            <TaskIconPickerPopover
                anchorEl={anchor}
                value={icon}
                color={color}
                onSelect={(key) => onChange({ icon: key })}
                onSelectColor={(hex) => onChange({ color: hex })}
                onClose={() => setAnchor(null)}
            />
        </>
    );
}

/** 메일함 한 줄 */
function FolderRow({
    folder,
    onEdit,
    onChanged,
    rules = [],
    onEditRule,
}: {
    folder: MailUserFolder;
    onEdit: () => void;
    onChanged: () => void;
    /** 이 메일함으로 옮기는 내 규칙(0.4.122) — 줄 아래 "들어오는 규칙" 으로 보이고 누르면 그 규칙 창. */
    rules?: MailRule[];
    onEditRule?: (rule: MailRule) => void;
}) {
    const [busy, setBusy] = useState(false);
    const canManage = folder.can_manage !== false;
    const shared = folder.scope === "shared";

    // 행에서 바로 바꾸는 건 아이콘/색뿐 — 이름·공용 여부는 ✎(수정) 창에서
    const patchIcon = useCallback(
        async (body: { icon?: string; color?: string }) => {
            setBusy(true);
            try {
                unwrap(await mailApi.updateFolder(folder.seq, body), t("folderSaveFailed"));
                onChanged();
            } catch (error) {
                ErrorAlert({ message: error instanceof Error ? error.message : t("folderSaveFailed") });
            } finally {
                setBusy(false);
            }
        },
        [folder.seq, onChanged]
    );
    const remove = useCallback(() => {
        ConfirmDialog({
            title: t("deleteFolder"),
            message: t("deleteFolderConfirm", { name: folder.name }),
            onConfirm: () =>
                void (async () => {
                    try {
                        const res = unwrap(await mailApi.deleteFolder(folder.seq), t("folderDeleteFailed"));
                        SuccessAlert(
                            res.moved > 0
                                ? t("folderDeletedMoved", { count: res.moved })
                                : t("folderDeleted")
                        );
                        onChanged();
                    } catch (error) {
                        ErrorAlert({
                            message: error instanceof Error ? error.message : t("folderDeleteFailed"),
                        });
                    }
                })(),
        });
    }, [folder, onChanged]);

    // 비우기(2026-10-21) — 안의 메일을 휴지통으로 옮긴다. 지우지 않으니 휴지통에서 되돌리면 이 메일함으로 돌아온다.
    const empty = useCallback(() => {
        ConfirmDialog({
            title: t("emptyFolder"),
            message: t("emptyFolderConfirm", { name: folder.name, count: folder.message_count ?? 0 }),
            onConfirm: () =>
                void (async () => {
                    setBusy(true);
                    try {
                        const res = unwrap(await mailApi.emptyFolder(folder.seq), t("folderEmptyFailed"));
                        SuccessAlert(t("movedToTrash", { count: res.moved }));
                        onChanged();
                    } catch (error) {
                        ErrorAlert({ message: error instanceof Error ? error.message : t("folderEmptyFailed") });
                    } finally {
                        setBusy(false);
                    }
                })(),
        });
    }, [folder, onChanged]);
    const isEmpty = (folder.message_count ?? 0) === 0;

    // 모바일은 폭이 좁아 [아이콘][이름·칩][✎ 비우기 🗑] 1줄 + [건수 · 크기] 2줄로 나눈다(데스크톱은 한 줄 4열).
    const isMobile = useIsMobile();
    return (
        <Box
            sx={{
                display: "grid",
                gridTemplateColumns: isMobile ? "40px minmax(0, 1fr) auto" : "40px minmax(0, 1fr) auto auto",
                alignItems: "center",
                columnGap: 1.5,
                rowGap: isMobile ? 0.25 : 1.5,
                px: 2,
                py: 1.25,
                border: "1px solid #e2e8f0",
                borderRadius: 1.5,
                bgcolor: "#fff",
            }}
        >
            <FolderIconButton
                icon={folder.icon}
                color={folder.color}
                shared={shared}
                disabled={!canManage || busy}
                onChange={(next) => void patchIcon(next)}
            />
            <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: "15px", fontWeight: 600, color: "#111" }}>
                    {folder.name}
                </Typography>
                <ScopeChip shared={shared} teamName={folder.team_name} />
            </Stack>
            {/* 메일 수 · 스토리지 사용량 — 데스크톱은 오른쪽 컬럼, 모바일은 2줄째(이름 아래) */}
            <Typography
                noWrap
                sx={{
                    fontSize: "13.5px",
                    color: "#475569",
                    textAlign: isMobile ? "left" : "right",
                    ...(isMobile ? { gridColumn: "2 / -1", gridRow: 2 } : {}),
                }}
            >
                {t("messageCount", { count: folder.message_count ?? 0 })} · {formatBytes(folder.total_size ?? 0)}
            </Typography>
            <Stack
                direction="row"
                spacing={0.25}
                alignItems="center"
                sx={isMobile ? { gridColumn: 3, gridRow: 1 } : undefined}
            >
                <Tooltip title={canManage ? t("edit") : t("sharedFolderEditOnly")}>
                    <span>
                        <IconButton size="small" onClick={onEdit} aria-label={t("edit")} disabled={!canManage}>
                            <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                    </span>
                </Tooltip>
                <Tooltip title={!canManage ? t("sharedFolderEmptyOnly") : isEmpty ? t("isEmpty") : t("emptyToTrash")}>
                    <span>
                        <IconButton size="small" onClick={empty} aria-label={t("empty")} disabled={!canManage || isEmpty || busy}>
                            <DeleteSweepOutlinedIcon fontSize="small" />
                        </IconButton>
                    </span>
                </Tooltip>
                <Tooltip title={canManage ? t("delete") : t("sharedFolderDeleteOnly")}>
                    <span>
                        <IconButton size="small" onClick={remove} aria-label={t("delete")} disabled={!canManage}>
                            <TrashIcon fontSize="small" />
                        </IconButton>
                    </span>
                </Tooltip>
            </Stack>
            {/* 들어오는 규칙(2026-12-03 사용자 지적 "메일함으로 들어오는 규칙을 볼 수 있는 방법이 없어") — 이름 아래 한 줄, 규칙 이름을 누르면 그 규칙 창. */}
            {rules.length > 0 ? (
                <Box
                    sx={{
                        gridColumn: "2 / -1",
                        gridRow: isMobile ? 3 : 2,
                        display: "flex",
                        alignItems: "center",
                        flexWrap: "wrap",
                        columnGap: 1,
                        rowGap: 0.5,
                        fontSize: "13.5px",
                        color: "#475569",
                        mt: isMobile ? 0.5 : -0.75,
                    }}
                >
                    <FilterAltOutlinedIcon sx={{ fontSize: 16 }} />
                    <span>{t("folderRulesIn")}</span>
                    {rules.map((rule) => (
                        <Box
                            key={rule.seq}
                            component="button"
                            type="button"
                            onClick={() => onEditRule?.(rule)}
                            disabled={!onEditRule}
                            sx={{
                                all: "unset",
                                cursor: onEditRule ? "pointer" : "default",
                                color: rule.enabled ? "primary.main" : "#94a3b8",
                                textDecoration: rule.enabled ? "none" : "line-through",
                                "&:hover": onEditRule ? { textDecoration: "underline" } : undefined,
                            }}
                        >
                            {rule.name}
                        </Box>
                    ))}
                </Box>
            ) : null}
        </Box>
    );
}

/** 이 메일함으로 옮기는 규칙(순서대로). */
function rulesInto(rules: MailRule[] | undefined, folderSeq: number): MailRule[] {
    return (rules ?? [])
        .filter((rule) => rule.actions?.move_to === "custom" && Number(rule.actions.mail_folder_seq) === folderSeq)
        .sort((a, b) => a.sort_order - b.sort_order || a.seq - b.seq);
}

/** 메일함 목록(+ 행의 ✎ 로 여는 수정 창) */
export function MailFoldersList({
    folders,
    onChanged,
    rules,
    onEditRule,
}: {
    folders: MailUserFolder[];
    onChanged: () => void;
    rules?: MailRule[]; // 내 규칙 — 메일함마다 들어오는 규칙을 보인다(0.4.122)
    onEditRule?: (rule: MailRule) => void;
}) {
    const [editing, setEditing] = useState<MailUserFolder | null>(null);
    return (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, width: "100%" }}>
            {folders.length === 0 ? (
                <Typography sx={{ fontSize: "15px", color: "#111", py: 2, textAlign: "center" }}>
                    {t("noFolders")}
                </Typography>
            ) : null}
            {folders.map((folder) => (
                <FolderRow key={folder.seq} folder={folder} onEdit={() => setEditing(folder)} onChanged={onChanged} rules={rulesInto(rules, folder.seq)} onEditRule={onEditRule} />
            ))}
            <MailFolderFormDialog
                open={Boolean(editing)}
                folder={editing}
                onClose={() => setEditing(null)}
                onChanged={onChanged}
            />
        </Box>
    );
}

/** 메일함 추가/수정 다이얼로그 — [아이콘][이름] + 공용 스위치(액션바). folder 가 있으면 수정 */
export function MailFolderFormDialog({
    open,
    folder,
    onClose,
    onChanged,
}: {
    open: boolean; // 열림
    folder?: MailUserFolder | null; // 수정 대상(없으면 신규)
    onClose: () => void; // 닫기
    onChanged: (created?: MailUserFolder) => void; // 저장 후(목록 재조회) — 새로 만들었으면 만든 메일함을 넘긴다(규칙 창이 바로 고른다)
}) {
    const isMobile = useIsMobile();
    const FormDialog = useMuaFormDialog();
    // 기기 뒤로가기로 닫힌다(mfd 는 히스토리를 안 건드린다). 취소/← 도 같은 경로로 닫아 히스토리 칸을 소비한다.
    const { requestClose } = useDialogBackClose({ open, onClose, modalId: "mail-folder-form-dialog" });
    const isEdit = Boolean(folder && folder.seq > 0);
    const [name, setName] = useState("");
    const [shared, setShared] = useState(false);
    const [icon, setIcon] = useState("");
    const [color, setColor] = useState("");
    const [busy, setBusy] = useState(false);
    // 공용 소속 팀 — 팀 주입 앱에서 신규+공용일 때만 고른다(팀별로 공용 메일함이 다르다).
    const teams = useMuaTeams();
    const currentTeamSeq = useMuaCurrentTeamSeq();
    const [teamSeq, setTeamSeq] = useState(0);
    // 공용 메일함을 만들 수 있는 팀(0.4.125) — 권한이 없는 팀은 고르지 못하고, 하나도 없으면 공용 스위치를 숨긴다.
    // 팀이 없는 앱은 서버가 막는 대로 둔다. 이미 공용인 메일함은 스위치를 그대로 보인다(고칠 권한은 목록이 거른다).
    const shareTeams = useMemo(() => teams.filter((team) => team.canManageShared !== false), [teams]);
    const canShare = teams.length === 0 || shareTeams.length > 0 || folder?.scope === "shared";
    // 열릴 때 대상 값으로 초기화(신규는 비움)
    useEffect(() => {
        if (!open) return;
        setName(folder?.name ?? "");
        setShared(folder?.scope === "shared");
        setIcon(folder?.icon ?? "");
        setColor(folder?.color ?? "");
        setTeamSeq(
            Number(folder?.team_seq ?? 0) ||
                (shareTeams.some((t) => t.seq === currentTeamSeq) ? currentTeamSeq : (shareTeams[0]?.seq ?? 0))
        );
        // teams/currentTeamSeq 는 열림 시점 초기값 재료일 뿐이다 — 의존성에 넣으면 열림 중 재초기화된다.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, folder]);

    const save = useCallback(async () => {
        const next = name.trim();
        if (!next) return;
        setBusy(true);
        let created: MailUserFolder | undefined;
        try {
            const body = {
                name: next,
                scope: shared ? ("shared" as const) : ("personal" as const),
                icon,
                color,
                // 공용 + 팀 주입 앱일 때만 팀을 싣는다(0 이면 서버가 현재 팀으로 정한다).
                ...(shared && teamSeq > 0 ? { team_seq: teamSeq } : {}),
            };
            if (isEdit && folder) {
                unwrap(await mailApi.updateFolder(folder.seq, body), t("folderSaveFailed"));
                SuccessAlert(t("folderSaved"));
            } else {
                created = unwrap(await mailApi.createFolder(body), t("folderAddFailed"));
                SuccessAlert(t("folderAdded"));
            }
            onClose();
            onChanged(created);
        } catch (error) {
            ErrorAlert({ message: error instanceof Error ? error.message : t("folderSaveFailed") });
        } finally {
            setBusy(false);
        }
    }, [name, shared, icon, color, teamSeq, isEdit, folder, onClose, onChanged]);

    return (
        <FormDialog
            fontScaleKey="MailFolderFormDialog"
            fullScreen={isMobile}
            mobilePresentation={isMobile ? "slide" : "dialog"}
            sx={isMobile ? MOBILE_FULL_WIDTH_ACTIONS_SX : undefined}
            open={open}
            onClose={requestClose}
            title={{ text: isEdit ? t("editFolder") : t("addFolder") }}
            titleIcons={{ delete: { visible: false } }}
            tabs={{ visible: false }}
            locale={formDialogLocale()}
            maxWidth="xs"
            scrollPastLastSection={false}
            contentBottomPadding={24}
            sections={[
                {
                    id: "mail-folder-form",
                    showTitle: false,
                    children: (
                        <Box sx={{ display: "grid", gap: 2, width: "100%" }}>
                            {/* 아이콘 버튼은 이름 입력칸 안(왼쪽)에 둔다 — 별도 칸으로 두면 폼이 두 덩이로 보인다. */}
                            <ClearTextField
                                label={t("folderName")}
                                size="medium"
                                fullWidth
                                autoFocus
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") void save();
                                }}
                                slotProps={{
                                    htmlInput: { maxLength: 100, style: { fontSize: 15 } },
                                    input: {
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <FolderIconButton
                                                    icon={icon}
                                                    color={color}
                                                    shared={shared}
                                                    onChange={(next) => {
                                                        if (next.icon !== undefined) setIcon(next.icon);
                                                        if (next.color !== undefined) setColor(next.color);
                                                    }}
                                                />
                                            </InputAdornment>
                                        ),
                                    },
                                }}
                            />
                            {/* 모바일은 액션바가 좁아 공용 스위치를 본문(안내 위)에 둔다 — 액션바에는 버튼만 오른쪽으로. */}
                            {isMobile && canShare ? (
                                <FormControlLabel
                                    control={<Switch checked={shared} onChange={(_, v) => setShared(v)} />}
                                    label={t("sharedFolder")}
                                    sx={{ ml: 0 }}
                                />
                            ) : null}
                            {/* 어느 팀의 공용인지 — 팀 주입 앱에서 신규일 때만 고른다(만든 뒤에는 팀을 바꾸지 않는다). */}
                            {shared && !isEdit && shareTeams.length > 0 ? (
                                <TextField
                                    select
                                    label={t("sharedTeam")}
                                    value={teamSeq || ""}
                                    onChange={(e) => setTeamSeq(Number(e.target.value) || 0)}
                                    fullWidth
                                    slotProps={{ htmlInput: { style: { fontSize: 15 } } }}
                                >
                                    {shareTeams.map((t) => (
                                        <MenuItem key={t.seq} value={t.seq}>
                                            {t.name}
                                        </MenuItem>
                                    ))}
                                </TextField>
                            ) : null}
                            <Typography
                                sx={{
                                    fontSize: "15px",
                                    color: "#111",
                                    bgcolor: "#f1f5f9",
                                    borderRadius: 1,
                                    px: 2,
                                    py: 1.5,
                                    lineHeight: 1.6,
                                }}
                            >
                                {teams.length > 0 ? t("folderNoteTeam") : t("folderNoteCompany")}
                            </Typography>
                        </Box>
                    ),
                },
            ]}
            actions={{
                visible: true,
                showCancelButton: false,
                // 모바일은 [취소][저장] 50/50 전폭(공용 스위치는 본문), 데스크톱은 스위치 왼쪽 + 버튼 오른쪽
                ...(isMobile
                    ? {
                          left: (
                              <Stack direction="row" sx={{ width: "100%", gap: 1.5 }}>
                                  <Button
                                      variant="outlined"
                                      onClick={requestClose}
                                      disabled={busy}
                                      sx={{ flex: 1, minWidth: 0, whiteSpace: "nowrap" }}
                                  >
                                      {t("cancel")}
                                  </Button>
                                  <Button
                                      variant="contained"
                                      onClick={() => void save()}
                                      disabled={busy || !name.trim()}
                                      sx={{ flex: 1, minWidth: 0, whiteSpace: "nowrap" }}
                                  >
                                      {t("save")}
                                  </Button>
                              </Stack>
                          ),
                      }
                    : {
                          left: canShare ? (
                              <FormControlLabel
                                  control={<Switch checked={shared} onChange={(_, v) => setShared(v)} />}
                                  label={t("sharedFolder")}
                                  sx={{ ml: 0 }}
                              />
                          ) : undefined,
                          right: (
                              <Stack direction="row" spacing={1}>
                                  <Button variant="outlined" onClick={requestClose} disabled={busy}>
                                      {t("cancel")}
                                  </Button>
                                  <Button
                                      variant="contained"
                                      onClick={() => void save()}
                                      disabled={busy || !name.trim()}
                                  >
                                      {t("save")}
                                  </Button>
                              </Stack>
                          ),
                      }),
            }}
        />
    );
}
