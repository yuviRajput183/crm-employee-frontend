import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import ChannelPartnerStepper from './components/ChannelPartnerStepper';
import { apiGetPublicPartner } from '@/services/channelPartnerInvitation.api';

const AddChannelPartnerDocumentsReview = ({ publicMode = false, publicConfig = null }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const previousState = publicMode ? (publicConfig?.sessionState || {}) : (location.state || {});
    const channelPartnerId = previousState.channelPartnerId;
    const [status, setStatus] = useState(previousState.partner?.documents?.status || previousState.documentStatus || 'SUBMITTED');
    
    const baseURL = import.meta.env.VITE_API_BASE_URL || (window.location.hostname === 'localhost' ? 'http://localhost:3000/api/v1' : window.location.origin + '/api/v1');

    useEffect(() => {
        if (!channelPartnerId) {
            if (publicMode && publicConfig?.onStageNavigate) {
                publicConfig.onStageNavigate('verification');
            } else {
                navigate('/admin/list_channel_partner');
            }
            return;
        }

        const fetchDetails = async () => {
            try {
                const res = publicMode
                    ? await apiGetPublicPartner(publicConfig.sessionToken)
                    : await axios.get(`${baseURL}/channel-partners/${channelPartnerId}`, {
                        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
                        withCredentials: true
                    });
                
                const cp = res.data.data;
                if (cp.documents) {
                    setStatus(cp.documents.status || 'SUBMITTED');
                    
                    // If rejected, kick them back to upload stage
                    if (cp.documents.status === 'REJECTED') {
                        if (publicMode && publicConfig?.onStageNavigate) {
                            publicConfig.onStageNavigate('documents', { ...previousState, partnerDetails: cp });
                        } else {
                            navigate('/admin/add_channel_partner_documents', {
                                state: { ...previousState, partnerDetails: cp }
                            });
                        }
                    }
                }
            } catch (err) {
                if (publicMode && publicConfig?.onSessionError?.(err)) return;
                console.error("Failed to fetch partner details", err);
            }
        };

        fetchDetails();

        if (publicMode) {
            const intervalId = setInterval(fetchDetails, 10000);
            return () => clearInterval(intervalId);
        }
    }, [channelPartnerId, navigate, baseURL, publicMode]);

    return (
        <div className={publicMode ? '' : 'px-6 py-6 bg-white rounded shadow min-h-screen'}>
            {!publicMode && (
                <>
                    <div className="flex gap-2 items-center pb-4 border-b-2 mb-6">
                        <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center font-bold text-gray-600">
                            CP
                        </div>
                        <h1 className="text-2xl font-bold">Add Channel Partner - Documents Review</h1>
                    </div>

                    <ChannelPartnerStepper currentStage={7} />
                </>
            )}

            <div className={`${publicMode ? 'mt-4' : 'mt-16'} max-w-4xl mx-auto`}>
                <h2 className="text-xl font-bold mb-6">Document Review Status</h2>

                {status === 'SUBMITTED' && (
                    <Alert className="bg-blue-50 text-blue-800 border-blue-300 py-6 mb-6">
                        <span className="font-semibold block mb-2 text-lg">In Review</span> 
                        It takes around 24-72 hours to review your documents. Kindly wait for the approval.
                    </Alert>
                )}

                {status === 'APPROVED' && (
                    <Alert className="bg-green-50 text-green-800 border-green-300 py-6 mb-6">
                        <div className="mb-4">
                            <span className="font-semibold block mb-2 text-lg">Approved</span> 
                            Your documents are now approved.
                        </div>
                        <Button 
                            onClick={() => {
                                if (publicMode && publicConfig?.onStageNavigate) {
                                    publicConfig.onStageNavigate('agreement', previousState);
                                } else {
                                    navigate('/admin/add_channel_partner_agreement', {
                                        state: previousState
                                    });
                                }
                            }} 
                            className="bg-green-600 hover:bg-green-700 text-white"
                        >
                            Continue to Agreement Generation
                        </Button>
                    </Alert>
                )}

                <div className="mt-8 pt-4 border-t border-gray-200">
                    <Button 
                        variant="outline"
                        onClick={() => {
                            if (publicMode && publicConfig?.onStageNavigate) {
                                publicConfig.onStageNavigate('documents', previousState);
                            } else {
                                navigate('/admin/add_channel_partner_documents', { state: previousState });
                            }
                        }}
                        className="px-8"
                    >
                        Back
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default AddChannelPartnerDocumentsReview;
