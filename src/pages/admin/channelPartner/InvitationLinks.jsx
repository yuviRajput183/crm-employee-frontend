import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert } from '@/components/ui/alert';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    apiCreateInvitation,
    apiListInvitations,
    apiRevokeInvitation,
} from '@/services/channelPartnerInvitation.api';
import { getErrorMessage } from '@/lib/helpers/get-message';
import { Copy, Check, Eye, Ban, Plus, Link2, Search } from 'lucide-react';

const STATUS_BADGE_MAP = {
    active: 'bg-green-100 text-green-800 border-green-200',
    used: 'bg-blue-100 text-blue-800 border-blue-200',
    expired: 'bg-amber-100 text-amber-800 border-amber-200',
    revoked: 'bg-red-100 text-red-800 border-red-200',
};

const SESSION_LINKS_KEY = 'cp_generated_invitation_links_session';

const loadSessionLinks = () => {
    try {
        const raw = sessionStorage.getItem(SESSION_LINKS_KEY);
        return raw ? JSON.parse(raw) : {};
    } catch {
        return {};
    }
};

const saveSessionLink = (id, url) => {
    try {
        const current = loadSessionLinks();
        current[id] = url;
        sessionStorage.setItem(SESSION_LINKS_KEY, JSON.stringify(current));
    } catch {
        // Ignore storage errors
    }
};

const InvitationLinks = () => {
    const navigate = useNavigate();

    // Generate form state
    const [showGenerateForm, setShowGenerateForm] = useState(false);
    const [expirationOption, setExpirationOption] = useState('7_days');
    const [customExpiresAt, setCustomExpiresAt] = useState('');
    const [maxRegistrations, setMaxRegistrations] = useState('1');
    const [isGenerating, setIsGenerating] = useState(false);
    const [generateError, setGenerateError] = useState('');
    const [newlyGenerated, setNewlyGenerated] = useState(null);
    const [copiedId, setCopiedId] = useState(null);

    // Table & filter state
    const [invitations, setInvitations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [listError, setListError] = useState('');
    const [search, setSearch] = useState('');
    const [searchInput, setSearchInput] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalCount, setTotalCount] = useState(0);
    const limit = 10;

    // Session cache of raw URLs generated in this browser session (never stored in DB)
    const [sessionUrls, setSessionUrls] = useState(() => loadSessionLinks());

    // Revoke confirmation modal state
    const [revokeTarget, setRevokeTarget] = useState(null);
    const [isRevoking, setIsRevoking] = useState(false);
    const [actionMessage, setActionMessage] = useState('');

    const fetchInvitations = useCallback(async () => {
        setLoading(true);
        setListError('');
        try {
            const res = await apiListInvitations({
                page,
                limit,
                search,
                status: statusFilter,
            });
            const data = res?.data?.data;
            setInvitations(data?.invitations || []);
            setTotalPages(data?.totalPages || 1);
            setTotalCount(data?.totalCount || 0);
        } catch (err) {
            setListError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, [page, search, statusFilter]);

    useEffect(() => {
        fetchInvitations();
    }, [fetchInvitations]);

    const handleCopy = async (text, key) => {
        if (!text) return;
        try {
            await navigator.clipboard.writeText(text);
            setCopiedId(key);
            setTimeout(() => setCopiedId(null), 2500);
        } catch {
            // Fallback
            const textarea = document.createElement('textarea');
            textarea.value = text;
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
            setCopiedId(key);
            setTimeout(() => setCopiedId(null), 2500);
        }
    };

    const handleGenerate = async (e) => {
        e.preventDefault();
        setGenerateError('');
        setActionMessage('');

        const parsedMax = parseInt(maxRegistrations, 10);
        if (isNaN(parsedMax) || parsedMax < 1) {
            setGenerateError('Maximum registrations must be at least 1.');
            return;
        }
        if (expirationOption === 'custom' && !customExpiresAt) {
            setGenerateError('Please choose a custom expiration date and time.');
            return;
        }

        setIsGenerating(true);
        try {
            const payload = {
                expirationOption,
                maxRegistrations: parsedMax,
            };
            if (expirationOption === 'custom') {
                payload.expiresAt = new Date(customExpiresAt).toISOString();
            }

            const res = await apiCreateInvitation(payload);
            const created = res?.data?.data;
            if (created) {
                setNewlyGenerated(created);
                if (created._id && created.registrationUrl) {
                    saveSessionLink(created._id, created.registrationUrl);
                    setSessionUrls((prev) => ({ ...prev, [created._id]: created.registrationUrl }));
                }
                setPage(1);
                await fetchInvitations();
            }
        } catch (err) {
            setGenerateError(getErrorMessage(err));
        } finally {
            setIsGenerating(false);
        }
    };

    const handleRevokeConfirm = async () => {
        if (!revokeTarget) return;
        setIsRevoking(true);
        setListError('');
        setActionMessage('');
        try {
            await apiRevokeInvitation(revokeTarget._id);
            setActionMessage('Invitation link revoked successfully.');
            setRevokeTarget(null);
            await fetchInvitations();
        } catch (err) {
            setListError(getErrorMessage(err));
            setRevokeTarget(null);
        } finally {
            setIsRevoking(false);
        }
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        setPage(1);
        setSearch(searchInput.trim());
    };

    const minCustomDateTime = () => {
        const d = new Date(Date.now() + 5 * 60 * 1000);
        d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
        return d.toISOString().slice(0, 16);
    };

    return (
        <div className="p-4 sm:p-6 bg-white rounded shadow mx-auto mt-4 min-h-screen">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b pb-4 mb-6">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center">
                        <Link2 size={20} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Channel Partner Invitation Links</h1>
                        <p className="text-sm text-gray-500">
                            Generate secure private registration links for prospective Channel Partners.
                        </p>
                    </div>
                </div>
                <Button
                    onClick={() => {
                        setShowGenerateForm((prev) => !prev);
                        setGenerateError('');
                    }}
                    className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-2"
                >
                    <Plus size={16} />
                    {showGenerateForm ? 'Hide Generator' : 'Generate Invitation Link'}
                </Button>
            </div>

            {actionMessage && (
                <Alert className="mb-4 bg-green-50 text-green-800 border-green-300">
                    {actionMessage}
                </Alert>
            )}

            {listError && (
                <Alert variant="destructive" className="mb-4">
                    {listError}
                </Alert>
            )}

            {/* Generate Invitation Form */}
            {showGenerateForm && (
                <div className="mb-6 p-5 border rounded-lg bg-gray-50 shadow-sm">
                    <h2 className="text-lg font-semibold mb-4 text-gray-800">Generate Private Registration Link</h2>
                    {generateError && (
                        <Alert variant="destructive" className="mb-4">
                            {generateError}
                        </Alert>
                    )}

                    <form onSubmit={handleGenerate} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Link Expiration <span className="text-red-500">*</span>
                            </label>
                            <Select value={expirationOption} onValueChange={setExpirationOption}>
                                <SelectTrigger className="bg-white">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="1_day">1 Day</SelectItem>
                                    <SelectItem value="7_days">7 Days</SelectItem>
                                    <SelectItem value="15_days">15 Days</SelectItem>
                                    <SelectItem value="30_days">30 Days</SelectItem>
                                    <SelectItem value="no_expiry">No Time Limit (Never Expires)</SelectItem>
                                    <SelectItem value="custom">Custom Date &amp; Time</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {expirationOption === 'custom' && (
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Custom Expiration <span className="text-red-500">*</span>
                                </label>
                                <Input
                                    type="datetime-local"
                                    min={minCustomDateTime()}
                                    value={customExpiresAt}
                                    onChange={(e) => setCustomExpiresAt(e.target.value)}
                                    className="bg-white"
                                    required
                                />
                            </div>
                        )}

                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Maximum Registrations <span className="text-red-500">*</span>
                            </label>
                            <Input
                                type="number"
                                min={1}
                                max={10000}
                                value={maxRegistrations}
                                onChange={(e) => setMaxRegistrations(e.target.value)}
                                className="bg-white"
                                required
                            />
                        </div>

                        <div className="flex gap-2">
                            <Button
                                type="submit"
                                disabled={isGenerating}
                                className="bg-green-600 hover:bg-green-700 text-white"
                            >
                                {isGenerating ? 'Generating...' : 'Generate Link'}
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setShowGenerateForm(false)}
                            >
                                Cancel
                            </Button>
                        </div>
                    </form>
                </div>
            )}

            {/* Newly Generated URL Banner */}
            {newlyGenerated && (
                <div className="mb-6 p-4 border border-green-300 bg-green-50 rounded-lg">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
                        <h3 className="font-semibold text-green-900">
                            Private Registration Link Created
                        </h3>
                        <span className="text-xs text-green-700">
                            Copy this link now. For security, the raw token is never stored and cannot be retrieved again after leaving this session.
                        </span>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                        <Input
                            readOnly
                            value={newlyGenerated.registrationUrl}
                            className="bg-white font-mono text-xs sm:text-sm"
                        />
                        <Button
                            type="button"
                            onClick={() => handleCopy(newlyGenerated.registrationUrl, 'banner')}
                            className="bg-green-700 hover:bg-green-800 text-white flex items-center gap-1 shrink-0"
                        >
                            {copiedId === 'banner' ? <Check size={16} /> : <Copy size={16} />}
                            {copiedId === 'banner' ? 'Copied!' : 'Copy Link'}
                        </Button>
                    </div>
                </div>
            )}

            {/* Search & Filters */}
            <div className="flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center mb-4">
                <form onSubmit={handleSearchSubmit} className="flex gap-2 flex-1 max-w-md">
                    <div className="relative flex-1">
                        <Search size={16} className="absolute left-3 top-3 text-gray-400" />
                        <Input
                            placeholder="Search by creator, mobile, email, app no..."
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            className="pl-9"
                        />
                    </div>
                    <Button type="submit" variant="outline">
                        Search
                    </Button>
                    {search && (
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => {
                                setSearchInput('');
                                setSearch('');
                                setPage(1);
                            }}
                        >
                            Clear
                        </Button>
                    )}
                </form>

                <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-600 font-medium">Status:</span>
                    <Select
                        value={statusFilter}
                        onValueChange={(val) => {
                            setStatusFilter(val);
                            setPage(1);
                        }}
                    >
                        <SelectTrigger className="w-[190px]">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Statuses</SelectItem>
                            <SelectItem value="active">Active</SelectItem>
                            <SelectItem value="used">Used / Limit Reached</SelectItem>
                            <SelectItem value="expired">Expired</SelectItem>
                            <SelectItem value="revoked">Revoked</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </div>

            {/* Invitation Links Table */}
            <div className="border rounded-lg overflow-x-auto shadow-sm">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-gray-100">
                            <TableHead className="font-semibold">S.No</TableHead>
                            <TableHead className="font-semibold">Created Date</TableHead>
                            <TableHead className="font-semibold">Expiration Date</TableHead>
                            <TableHead className="font-semibold text-center">Max Reg.</TableHead>
                            <TableHead className="font-semibold text-center">Completed</TableHead>
                            <TableHead className="font-semibold text-center">Remaining</TableHead>
                            <TableHead className="font-semibold">Created By</TableHead>
                            <TableHead className="font-semibold">Status</TableHead>
                            <TableHead className="font-semibold text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {loading ? (
                            <TableRow>
                                <TableCell colSpan={9} className="text-center py-8 text-gray-500">
                                    Loading invitation links...
                                </TableCell>
                            </TableRow>
                        ) : invitations.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={9} className="text-center py-8 text-gray-500">
                                    No invitation links found.
                                </TableCell>
                            </TableRow>
                        ) : (
                            invitations.map((inv, idx) => {
                                const serial = (page - 1) * limit + idx + 1;
                                const sessionUrl = sessionUrls[inv._id];
                                const badgeClass = STATUS_BADGE_MAP[inv.status] || 'bg-gray-100 text-gray-800';
                                return (
                                    <TableRow key={inv._id} className="hover:bg-gray-50">
                                        <TableCell className="font-medium">{serial}</TableCell>
                                        <TableCell className="text-sm text-gray-700 whitespace-nowrap">
                                            {new Date(inv.createdAt).toLocaleString()}
                                        </TableCell>
                                        <TableCell className="text-sm text-gray-700 whitespace-nowrap">
                                            {inv.expiresAt ? new Date(inv.expiresAt).toLocaleString() : 'No Time Limit'}
                                        </TableCell>
                                        <TableCell className="text-center font-medium">{inv.maxRegistrations}</TableCell>
                                        <TableCell className="text-center font-medium text-blue-700">
                                            {inv.registrationCount}
                                        </TableCell>
                                        <TableCell className="text-center font-medium text-green-700">
                                            {inv.remainingRegistrations}
                                        </TableCell>
                                        <TableCell className="text-sm text-gray-700">
                                            {inv.createdBy?.name || 'Super Admin'}
                                        </TableCell>
                                        <TableCell>
                                            <span
                                                className={`px-2.5 py-1 text-xs font-semibold rounded-full border whitespace-nowrap ${badgeClass}`}
                                            >
                                                {inv.statusLabel}
                                            </span>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex justify-end gap-2">
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    disabled={!sessionUrl}
                                                    title={
                                                        sessionUrl
                                                            ? 'Copy invitation URL'
                                                            : 'Raw token is only available during the creation session for security'
                                                    }
                                                    onClick={() => handleCopy(sessionUrl, inv._id)}
                                                    className="flex items-center gap-1"
                                                >
                                                    {copiedId === inv._id ? <Check size={14} /> : <Copy size={14} />}
                                                    {copiedId === inv._id ? 'Copied' : 'Copy Link'}
                                                </Button>

                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        navigate(`/admin/channel_partner_invitations/${inv._id}`)
                                                    }
                                                    className="flex items-center gap-1 text-blue-700 border-blue-200 hover:bg-blue-50"
                                                >
                                                    <Eye size={14} />
                                                    Details
                                                </Button>

                                                {inv.rawStatus === 'active' && inv.status !== 'used' && inv.status !== 'expired' && (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => setRevokeTarget(inv)}
                                                        className="flex items-center gap-1 text-red-600 border-red-200 hover:bg-red-50"
                                                    >
                                                        <Ban size={14} />
                                                        Revoke
                                                    </Button>
                                                )}
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
            </div>

            {/* Pagination */}
            <div className="mt-4 flex flex-col sm:flex-row justify-between items-center gap-2 text-sm text-gray-600">
                <div>
                    Showing {invitations.length} of {totalCount} invitation(s)
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                        Previous
                    </Button>
                    <span>
                        Page {page} of {totalPages}
                    </span>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                        Next
                    </Button>
                </div>
            </div>

            {/* Revoke Confirmation Dialog */}
            {revokeTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
                    <div className="bg-white rounded-lg shadow-xl max-w-md w-full overflow-hidden">
                        <div className="px-6 py-4 border-b">
                            <h3 className="text-lg font-bold text-gray-900">Revoke Invitation Link</h3>
                        </div>
                        <div className="p-6 text-sm text-gray-700 space-y-2">
                            <p>
                                Are you sure you want to revoke this invitation link? Any active self-registration
                                sessions using this link will be blocked immediately.
                            </p>
                            <p className="text-xs text-gray-500">
                                Completed registrations: {revokeTarget.registrationCount} /{' '}
                                {revokeTarget.maxRegistrations}
                            </p>
                        </div>
                        <div className="px-6 py-4 bg-gray-50 border-t flex justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={isRevoking}
                                onClick={() => setRevokeTarget(null)}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                variant="destructive"
                                disabled={isRevoking}
                                onClick={handleRevokeConfirm}
                            >
                                {isRevoking ? 'Revoking...' : 'Confirm Revoke'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default InvitationLinks;
