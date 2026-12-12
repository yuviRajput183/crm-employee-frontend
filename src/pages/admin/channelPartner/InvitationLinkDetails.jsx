import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    apiGetInvitationDetails,
    apiRevokeInvitation,
} from '@/services/channelPartnerInvitation.api';
import { getErrorMessage } from '@/lib/helpers/get-message';
import { ArrowLeft, Ban, Eye } from 'lucide-react';

const STATUS_BADGE_MAP = {
    active: 'bg-green-100 text-green-800 border-green-200',
    used: 'bg-blue-100 text-blue-800 border-blue-200',
    expired: 'bg-amber-100 text-amber-800 border-amber-200',
    revoked: 'bg-red-100 text-red-800 border-red-200',
};

const InvitationLinkDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const [invitation, setInvitation] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [isRevoking, setIsRevoking] = useState(false);
    const [showRevokeDialog, setShowRevokeDialog] = useState(false);

    const fetchDetails = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const res = await apiGetInvitationDetails(id);
            setInvitation(res?.data?.data || null);
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        if (id) fetchDetails();
    }, [id, fetchDetails]);

    const handleRevoke = async () => {
        setIsRevoking(true);
        try {
            await apiRevokeInvitation(id);
            setShowRevokeDialog(false);
            await fetchDetails();
        } catch (err) {
            setError(getErrorMessage(err));
            setShowRevokeDialog(false);
        } finally {
            setIsRevoking(false);
        }
    };

    if (loading) {
        return <div className="p-8 text-center text-gray-500">Loading invitation details...</div>;
    }

    if (error && !invitation) {
        return (
            <div className="p-6 bg-white rounded shadow mx-auto mt-4 max-w-4xl">
                <Alert variant="destructive" className="mb-4">{error}</Alert>
                <Button variant="outline" onClick={() => navigate('/admin/channel_partner_invitations')}>
                    Back to Invitation Links
                </Button>
            </div>
        );
    }

    if (!invitation) return null;

    const badgeClass = STATUS_BADGE_MAP[invitation.status] || 'bg-gray-100 text-gray-800';

    return (
        <div className="p-6 bg-white rounded shadow mx-auto mt-4 max-w-6xl min-h-screen">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b pb-4 mb-6">
                <div className="flex items-center gap-3">
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate('/admin/channel_partner_invitations')}
                    >
                        <ArrowLeft size={18} />
                    </Button>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">Invitation Details</h1>
                        <p className="text-xs text-gray-500">ID: {invitation._id}</p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <span className={`px-3 py-1 text-xs font-semibold rounded-full border ${badgeClass}`}>
                        {invitation.statusLabel}
                    </span>
                    {invitation.rawStatus === 'active' && invitation.status === 'active' && (
                        <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => setShowRevokeDialog(true)}
                            className="flex items-center gap-1"
                        >
                            <Ban size={14} />
                            Revoke Link
                        </Button>
                    )}
                </div>
            </div>

            {error && (
                <Alert variant="destructive" className="mb-4">{error}</Alert>
            )}

            {/* Metadata Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <div className="p-4 border rounded-lg bg-gray-50">
                    <div className="text-xs text-gray-500 font-medium">Created By</div>
                    <div className="text-sm font-semibold mt-1">{invitation.createdBy?.name || 'Super Admin'}</div>
                    <div className="text-xs text-gray-500">{invitation.createdBy?.email || ''}</div>
                </div>
                <div className="p-4 border rounded-lg bg-gray-50">
                    <div className="text-xs text-gray-500 font-medium">Created Date</div>
                    <div className="text-sm font-semibold mt-1">
                        {new Date(invitation.createdAt).toLocaleString()}
                    </div>
                </div>
                <div className="p-4 border rounded-lg bg-gray-50">
                    <div className="text-xs text-gray-500 font-medium">Expiration Date</div>
                    <div className="text-sm font-semibold mt-1">
                        {invitation.expiresAt ? new Date(invitation.expiresAt).toLocaleString() : 'No Time Limit (Never Expires)'}
                    </div>
                </div>
                <div className="p-4 border rounded-lg bg-gray-50">
                    <div className="text-xs text-gray-500 font-medium">Registration Usage</div>
                    <div className="text-sm font-semibold mt-1">
                        {invitation.registrationCount} / {invitation.maxRegistrations} used
                    </div>
                    <div className="text-xs text-green-700 mt-0.5">
                        {invitation.remainingRegistrations} remaining
                    </div>
                </div>
            </div>

            {invitation.revokedAt && (
                <Alert className="mb-6 bg-red-50 text-red-800 border-red-200">
                    Revoked on {new Date(invitation.revokedAt).toLocaleString()}
                    {invitation.revokedBy?.name ? ` by ${invitation.revokedBy.name}` : ''}.
                </Alert>
            )}

            {/* Associated Channel Partner Accounts */}
            <div>
                <h2 className="text-lg font-semibold mb-3 text-gray-800">
                    Associated Channel Partner Registrations ({invitation.registrations?.length || 0})
                </h2>

                <div className="border rounded-lg overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-gray-100">
                                <TableHead>#</TableHead>
                                <TableHead>Application No</TableHead>
                                <TableHead>Partner Name</TableHead>
                                <TableHead>Mobile</TableHead>
                                <TableHead>Email</TableHead>
                                <TableHead>LSP Code</TableHead>
                                <TableHead>Partner Status</TableHead>
                                <TableHead>Registered At</TableHead>
                                <TableHead className="text-right">Action</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {!invitation.registrations || invitation.registrations.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={9} className="text-center py-8 text-gray-500">
                                        No Channel Partners have registered through this invitation yet.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                invitation.registrations.map((reg, index) => (
                                    <TableRow key={reg.channelPartnerId || index}>
                                        <TableCell>{index + 1}</TableCell>
                                        <TableCell className="font-medium">
                                            {reg.applicationNumber || 'N/A'}
                                        </TableCell>
                                        <TableCell>{reg.partnerName || 'Pending KYC'}</TableCell>
                                        <TableCell>{reg.mobile || '-'}</TableCell>
                                        <TableCell>{reg.email || '-'}</TableCell>
                                        <TableCell>{reg.code || 'Pending'}</TableCell>
                                        <TableCell className="capitalize">
                                            {reg.partnerStatus ? reg.partnerStatus.replace('_', ' ') : 'pending'}
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap">
                                            {reg.registeredAt ? new Date(reg.registeredAt).toLocaleString() : '-'}
                                        </TableCell>
                                        <TableCell className="text-right">
                                            {reg.channelPartnerId && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        navigate(`/admin/view_channel_partner/${reg.channelPartnerId}`)
                                                    }
                                                    className="inline-flex items-center gap-1"
                                                >
                                                    <Eye size={14} />
                                                    View Partner
                                                </Button>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </div>

            {showRevokeDialog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
                    <div className="bg-white rounded-lg shadow-xl max-w-md w-full overflow-hidden">
                        <div className="px-6 py-4 border-b">
                            <h3 className="text-lg font-bold text-gray-900">Revoke Invitation Link</h3>
                        </div>
                        <div className="p-6 text-sm text-gray-700">
                            Are you sure you want to revoke this invitation link? New and in-progress
                            registrations using this link will be blocked immediately.
                        </div>
                        <div className="px-6 py-4 bg-gray-50 border-t flex justify-end gap-2">
                            <Button
                                variant="outline"
                                disabled={isRevoking}
                                onClick={() => setShowRevokeDialog(false)}
                            >
                                Cancel
                            </Button>
                            <Button
                                variant="destructive"
                                disabled={isRevoking}
                                onClick={handleRevoke}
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

export default InvitationLinkDetails;
