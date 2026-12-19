import React, { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import logo from '@/assets/images/crm-logo.jpg';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import ChannelPartnerStepper from '@/pages/admin/channelPartner/components/ChannelPartnerStepper';
import AddChannelPartnerVerification from '@/pages/admin/channelPartner/AddChannelPartnerVerification';
import AddChannelPartner from '@/pages/admin/channelPartner/AddChannelPartner';
import AddChannelPartnerAadhaar from '@/pages/admin/channelPartner/AddChannelPartnerAadhaar';
import AddChannelPartnerBusiness from '@/pages/admin/channelPartner/AddChannelPartnerBusiness';
import AddChannelPartnerBank from '@/pages/admin/channelPartner/AddChannelPartnerBank';
import AddChannelPartnerDocuments from '@/pages/admin/channelPartner/AddChannelPartnerDocuments';
import AddChannelPartnerDocumentsReview from '@/pages/admin/channelPartner/AddChannelPartnerDocumentsReview';
import AddChannelPartnerAgreement from '@/pages/admin/channelPartner/AddChannelPartnerAgreement';
import {
    apiValidateInvitation,
    apiStartPublicSession,
    apiGetPublicSession,
} from '@/services/channelPartnerInvitation.api';
import { AlertTriangle, CheckCircle2, Clock, Loader2, ShieldCheck } from 'lucide-react';

const STAGE_KEY_TO_NUMBER = {
    verification: 1,
    pan: 2,
    aadhaar: 3,
    business: 4,
    bank: 5,
    documents: 6,
    documents_review: 7,
    agreement: 8,
    code_creation: 9,
};

const getSessionStorageKey = (token) => `cp_reg_session_${String(token || '').slice(0, 16)}`;

const mapBackendStageToKey = (sessionData) => {
    if (!sessionData) return 'verification';
    if (!sessionData.mobileVerified || !sessionData.emailVerified || !sessionData.channelPartnerId) {
        return 'verification';
    }
    const partner = sessionData.partner;
    if (partner?.code || sessionData.currentStage >= 10) {
        return 'code_creation';
    }
    if (sessionData.currentStage === 9) {
        return 'agreement';
    }
    if (sessionData.currentStage === 8 || partner?.documents?.status === 'SUBMITTED' || partner?.documents?.status === 'APPROVED') {
        if (partner?.documents?.status === 'REJECTED') {
            return 'documents';
        }
        return 'documents_review';
    }
    switch (sessionData.currentStage) {
        case 1:
        case 2:
        case 3:
            return 'pan';
        case 4:
            return 'aadhaar';
        case 5:
            return 'business';
        case 6:
            return 'bank';
        case 7:
            return 'documents';
        default:
            return 'pan';
    }
};

const PublicChannelPartnerRegistration = () => {
    const { token } = useParams();

    const [loading, setLoading] = useState(true);
    const [fatalError, setFatalError] = useState(null);
    const [invitationMeta, setInvitationMeta] = useState(null);
    const [sessionToken, setSessionToken] = useState('');
    const [sessionState, setSessionState] = useState({});
    const [activeStageKey, setActiveStageKey] = useState('verification');
    const [completionData, setCompletionData] = useState(null);

    const bootstrapSession = useCallback(async () => {
        if (!token) {
            setFatalError({
                code: 'INVALID_TOKEN',
                message: 'Registration invitation token is missing.',
            });
            setLoading(false);
            return;
        }

        setLoading(true);
        setFatalError(null);

        const storageKey = getSessionStorageKey(token);
        const existingSessionToken = sessionStorage.getItem(storageKey);

        // If user already started/completed a session in this browser tab, check it first
        if (existingSessionToken) {
            try {
                const sessRes = await apiGetPublicSession(existingSessionToken);
                const sData = sessRes?.data?.data;
                if (sData) {
                    setSessionToken(existingSessionToken);
                    setSessionState(sData);
                    if (sData.invitation) {
                        setInvitationMeta(sData.invitation);
                    }
                    if (sData.sessionStatus === 'COMPLETED' || sData.partner?.registrationCompletedAt) {
                        setCompletionData({
                            applicationNumber: sData.applicationNumber,
                            channelPartner: sData.partner,
                            registrationCompletedAt: sData.completedAt || sData.partner?.registrationCompletedAt,
                        });
                    }
                    setActiveStageKey(mapBackendStageToKey(sData));
                    setLoading(false);
                    return;
                }
            } catch (sessErr) {
                const errCode = sessErr?.response?.data?.code;
                if (['INVITATION_REVOKED', 'INVITATION_EXPIRED', 'INVITATION_LIMIT_REACHED', 'INVALID_TOKEN'].includes(errCode)) {
                    sessionStorage.removeItem(storageKey);
                    setFatalError({
                        code: errCode,
                        message: sessErr?.response?.data?.message || 'This invitation link is no longer valid.',
                    });
                    setLoading(false);
                    return;
                }
                // Otherwise (e.g. session expired), clear stale session and try fresh validation
                sessionStorage.removeItem(storageKey);
            }
        }

        try {
            const valRes = await apiValidateInvitation(token);
            setInvitationMeta(valRes?.data?.data || null);

            const startRes = await apiStartPublicSession(token);
            const started = startRes?.data?.data;
            if (started?.sessionToken) {
                sessionStorage.setItem(storageKey, started.sessionToken);
                setSessionToken(started.sessionToken);
                if (started.invitation) {
                    setInvitationMeta(started.invitation);
                }
                setSessionState({ currentStage: 1, mobileVerified: false, emailVerified: false });
                setActiveStageKey('verification');
            }
        } catch (err) {
            const errData = err?.response?.data;
            setFatalError({
                code: errData?.code || 'INVALID_INVITATION',
                message: errData?.message || 'This invitation link is invalid, expired, or has already been used.',
            });
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        bootstrapSession();
    }, [bootstrapSession]);

    const handleSessionError = useCallback(
        (err) => {
            const code = err?.response?.data?.code;
            if (
                [
                    'INVITATION_REVOKED',
                    'INVITATION_EXPIRED',
                    'INVITATION_LIMIT_REACHED',
                    'INVALID_TOKEN',
                    'SESSION_EXPIRED',
                    'SESSION_CANCELLED',
                    'SESSION_INVALID',
                ].includes(code)
            ) {
                if (token) {
                    sessionStorage.removeItem(getSessionStorageKey(token));
                }
                setFatalError({
                    code,
                    message:
                        err?.response?.data?.message ||
                        'Your registration session or invitation link is no longer valid.',
                });
                return true;
            }
            if (code === 'SESSION_ALREADY_COMPLETED' || code === 'DUPLICATE_SUBMISSION') {
                setActiveStageKey('documents_review');
                return true;
            }
            return false;
        },
        [token]
    );

    const handleStageNavigate = useCallback(
        async (targetKey, extraData = {}) => {
            setSessionState((prev) => ({ ...prev, ...extraData }));
            setActiveStageKey(targetKey);
            if (sessionToken) {
                try {
                    const res = await apiGetPublicSession(sessionToken);
                    if (res?.data?.data) {
                        setSessionState((prev) => ({ ...prev, ...extraData, ...res.data.data }));
                    }
                } catch {
                    // Non-fatal refresh
                }
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        [sessionToken]
    );

    const handleRegistrationCompleted = useCallback((data) => {
        setCompletionData(data);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }, []);

    const publicConfig = {
        invitationToken: token,
        sessionToken,
        sessionState,
        onStageNavigate: handleStageNavigate,
        onRegistrationCompleted: handleRegistrationCompleted,
        onSessionError: handleSessionError,
    };

    const renderHeader = () => (
        <header className="bg-white border-b shadow-sm">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <img src={logo} alt="Loan Sahayak" className="h-10 w-auto object-contain rounded" />
                    <div>
                        <h1 className="text-lg sm:text-xl font-bold text-gray-900">
                            Loan Sahayak — Channel Partner Registration
                        </h1>
                        <p className="text-xs text-gray-500 flex items-center gap-1">
                            <ShieldCheck size={14} className="text-green-600" />
                            Private Invitation Onboarding Portal
                        </p>
                    </div>
                </div>
                {!fatalError && invitationMeta && (
                    <div className="text-xs text-gray-700 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-full font-medium">
                        {invitationMeta.noExpiry || !invitationMeta.expiresAt
                            ? 'Link valid: No Time Limit'
                            : `Link valid until: ${new Date(invitationMeta.expiresAt).toLocaleString()}`}
                    </div>
                )}
            </div>
        </header>
    );

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex flex-col">
                {renderHeader()}
                <div className="flex-1 flex flex-col items-center justify-center p-6">
                    <Loader2 className="h-10 w-10 animate-spin text-blue-600 mb-3" />
                    <p className="text-gray-700 font-medium">Validating your invitation link...</p>
                    <p className="text-xs text-gray-500 mt-1">Please wait a moment.</p>
                </div>
            </div>
        );
    }

    if (fatalError) {
        const titleMap = {
            INVITATION_EXPIRED: 'Invitation Link Expired',
            INVITATION_REVOKED: 'Invitation Link Revoked',
            INVITATION_LIMIT_REACHED: 'Registration Limit Reached',
            SESSION_EXPIRED: 'Registration Session Expired',
            SESSION_CANCELLED: 'Registration Session Cancelled',
            INVALID_TOKEN: 'Invalid Invitation Link',
        };
        const title = titleMap[fatalError.code] || 'Invitation Unavailable';

        return (
            <div className="min-h-screen bg-gray-50 flex flex-col">
                {renderHeader()}
                <div className="flex-1 flex items-center justify-center p-4">
                    <div className="bg-white border rounded-xl shadow-md max-w-md w-full p-6 text-center space-y-4">
                        <div className="mx-auto w-14 h-14 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
                            <AlertTriangle size={28} />
                        </div>
                        <h2 className="text-xl font-bold text-gray-900">{title}</h2>
                        <Alert variant="destructive" className="text-left text-sm">
                            {fatalError.message}
                        </Alert>
                        <p className="text-xs text-gray-500">
                            Please contact your Loan Sahayak administrator to request a new registration link.
                        </p>
                        {fatalError.code === 'SESSION_EXPIRED' && (
                            <Button
                                type="button"
                                onClick={bootstrapSession}
                                className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                            >
                                Revalidate Link
                            </Button>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    const currentStepNumber = STAGE_KEY_TO_NUMBER[activeStageKey] || 1;

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            {renderHeader()}

            <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-6">
                <div className="bg-white rounded-xl shadow-sm border p-4 sm:p-6">
                    <ChannelPartnerStepper currentStage={currentStepNumber} />

                    {activeStageKey === 'verification' && (
                        <AddChannelPartnerVerification publicMode={true} publicConfig={publicConfig} />
                    )}

                    {activeStageKey === 'pan' && (
                        <AddChannelPartner publicMode={true} publicConfig={publicConfig} />
                    )}

                    {activeStageKey === 'aadhaar' && (
                        <AddChannelPartnerAadhaar publicMode={true} publicConfig={publicConfig} />
                    )}

                    {activeStageKey === 'business' && (
                        <AddChannelPartnerBusiness publicMode={true} publicConfig={publicConfig} />
                    )}

                    {activeStageKey === 'bank' && (
                        <AddChannelPartnerBank publicMode={true} publicConfig={publicConfig} />
                    )}

                    {activeStageKey === 'documents' && (
                        <AddChannelPartnerDocuments publicMode={true} publicConfig={publicConfig} />
                    )}

                    {activeStageKey === 'documents_review' && (
                        <AddChannelPartnerDocumentsReview publicMode={true} publicConfig={publicConfig} />
                    )}

                    {activeStageKey === 'agreement' && (
                        <AddChannelPartnerAgreement publicMode={true} publicConfig={publicConfig} />
                    )}

                    {activeStageKey === 'code_creation' && (
                        <div className="max-w-xl mx-auto my-10 p-6 sm:p-8 border border-green-200 bg-green-50 rounded-xl text-center space-y-4">
                            <div className="mx-auto w-14 h-14 rounded-full bg-green-100 text-green-700 flex items-center justify-center">
                                {sessionState?.partner?.code ? <CheckCircle2 size={32} /> : <Clock size={32} />}
                            </div>
                            <h2 className="text-2xl font-bold text-green-900">
                                {sessionState?.partner?.code
                                    ? 'Channel Partner Code Generated!'
                                    : 'Agreement Signed — Awaiting Code Activation'}
                            </h2>
                            <p className="text-sm text-green-800">
                                {sessionState?.partner?.code
                                    ? 'Your Channel Partner onboarding is complete and your partner code has been created.'
                                    : 'Your KYC, documents, and co-signed agreement are complete. Our administrative team will generate and activate your Channel Partner code shortly.'}
                            </p>

                            <div className="bg-white border border-green-200 rounded-lg p-4 text-left text-sm space-y-2">
                                <div className="flex justify-between">
                                    <span className="text-gray-500">Application Number:</span>
                                    <span className="font-semibold text-gray-900">
                                        {completionData?.applicationNumber || sessionState?.applicationNumber || 'Submitted'}
                                    </span>
                                </div>
                                {sessionState?.partner?.code && (
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Channel Partner Code:</span>
                                        <span className="font-bold text-green-700">
                                            {sessionState.partner.code}
                                        </span>
                                    </div>
                                )}
                                <div className="flex justify-between">
                                    <span className="text-gray-500">Registered Mobile:</span>
                                    <span className="font-medium text-gray-900">
                                        {completionData?.channelPartner?.mobile || sessionState?.mobile || '-'}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500">Registered Email:</span>
                                    <span className="font-medium text-gray-900">
                                        {completionData?.channelPartner?.email || sessionState?.email || '-'}
                                    </span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-500">Status:</span>
                                    <span className="font-semibold text-blue-700 capitalize">
                                        {sessionState?.partner?.status === 'active'
                                            ? 'Active'
                                            : sessionState?.partner?.code
                                            ? 'Pending Final Approval'
                                            : 'Pending Code Generation'}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => handleStageNavigate('agreement')}
                                >
                                    Back to Agreement
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
};

export default PublicChannelPartnerRegistration;
