import axios from "axios";

const resolveApiBaseUrl = () => {
    const configured = import.meta.env.VITE_API_BASE_URL;
    const currentHost = window.location.hostname;
    const isLocalHost = (h) => h === "localhost" || h === "127.0.0.1";

    if (configured) {
        try {
            const configuredHost = new URL(configured).hostname;
            if (!isLocalHost(configuredHost) || isLocalHost(currentHost)) {
                return configured;
            }
        } catch {
            return configured;
        }
    }

    if (window.location.port === "5173") {
        return `${window.location.protocol}//${currentHost}:3000/api/v1`;
    }
    return `${window.location.origin}/api/v1`;
};

const baseURL = resolveApiBaseUrl();

const getAdminHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem("token")}`,
});

const getSessionHeaders = (sessionToken) => ({
    "x-registration-session": sessionToken,
});

// ============================================================================
// Super Admin Management APIs
// ============================================================================

export const apiCreateInvitation = async (payload) => {
    return await axios.post(`${baseURL}/channel-partner-invitations`, payload, {
        headers: getAdminHeaders(),
        withCredentials: true,
    });
};

export const apiListInvitations = async (params = {}) => {
    return await axios.get(`${baseURL}/channel-partner-invitations`, {
        params,
        headers: getAdminHeaders(),
        withCredentials: true,
    });
};

export const apiGetInvitationDetails = async (id) => {
    return await axios.get(`${baseURL}/channel-partner-invitations/${id}`, {
        headers: getAdminHeaders(),
        withCredentials: true,
    });
};

export const apiRevokeInvitation = async (id) => {
    return await axios.patch(
        `${baseURL}/channel-partner-invitations/${id}/revoke`,
        {},
        {
            headers: getAdminHeaders(),
            withCredentials: true,
        }
    );
};

// ============================================================================
// Public Registration APIs
// ============================================================================

export const apiValidateInvitation = async (token) => {
    return await axios.get(
        `${baseURL}/channel-partner-invitations/validate/${encodeURIComponent(token)}`
    );
};

export const apiStartPublicSession = async (token) => {
    return await axios.post(`${baseURL}/channel-partner-invitations/public/session`, {
        token,
    });
};

export const apiGetPublicSession = async (sessionToken) => {
    return await axios.get(`${baseURL}/channel-partner-invitations/public/session`, {
        headers: getSessionHeaders(sessionToken),
    });
};

export const apiGetPublicStatusByMobile = async (sessionToken, mobile) => {
    return await axios.get(`${baseURL}/channel-partner-invitations/public/status`, {
        params: { mobile },
        headers: getSessionHeaders(sessionToken),
    });
};

export const apiSendPublicOtp = async (sessionToken, payload) => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/otp/send`,
        payload,
        { headers: getSessionHeaders(sessionToken) }
    );
};

export const apiVerifyPublicOtp = async (sessionToken, payload) => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/otp/verify`,
        payload,
        { headers: getSessionHeaders(sessionToken) }
    );
};

export const apiGetPublicPartner = async (sessionToken) => {
    return await axios.get(`${baseURL}/channel-partner-invitations/public/partner`, {
        headers: getSessionHeaders(sessionToken),
    });
};

export const apiVerifyPublicPan = async (sessionToken, pan, name, dob, isAuthPan = false) => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/pan/verify`,
        { pan, name, dob, isAuthPan },
        { headers: getSessionHeaders(sessionToken) }
    );
};

export const apiInitPublicAadhaarSDK = async (sessionToken) => {
    return await axios.get(`${baseURL}/channel-partner-invitations/public/aadhaar/init`, {
        headers: getSessionHeaders(sessionToken),
    });
};

export const apiVerifyPublicAadhaar = async (sessionToken, clientId) => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/aadhaar/verify`,
        { clientId },
        { headers: getSessionHeaders(sessionToken) }
    );
};

export const apiConfirmPublicAadhaar = async (sessionToken, payload) => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/aadhaar/confirm`,
        payload,
        { headers: getSessionHeaders(sessionToken) }
    );
};

export const apiGetPublicBusinessState = async (sessionToken) => {
    return await axios.get(`${baseURL}/channel-partner-invitations/public/business`, {
        headers: getSessionHeaders(sessionToken),
    });
};

export const apiSetPublicRegistrationType = async (sessionToken, registrationType) => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/business/registration-type`,
        { registrationType },
        { headers: getSessionHeaders(sessionToken) }
    );
};

export const apiCheckPublicUdyamPan = async (sessionToken) => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/business/udyam/pan-check`,
        {},
        { headers: getSessionHeaders(sessionToken) }
    );
};

export const apiSendPublicUdyamOtp = async (sessionToken, udyamNumber, mobileNumber) => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/business/udyam/send-otp`,
        { udyamNumber, mobileNumber },
        { headers: getSessionHeaders(sessionToken) }
    );
};

export const apiVerifyPublicUdyam = async (sessionToken, clientId, otp) => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/business/udyam/verify`,
        { clientId, otp },
        { headers: getSessionHeaders(sessionToken) }
    );
};

export const apiSubmitPublicUdyamDeclaration = async (sessionToken, payload) => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/business/udyam/declaration`,
        payload,
        { headers: getSessionHeaders(sessionToken) }
    );
};

export const apiCheckPublicGstPan = async (sessionToken) => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/business/gst/pan-check`,
        {},
        { headers: getSessionHeaders(sessionToken) }
    );
};

export const apiVerifyPublicGst = async (sessionToken, gstin) => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/business/gst/verify`,
        { gstin },
        { headers: getSessionHeaders(sessionToken) }
    );
};

export const apiSubmitPublicGstDeclaration = async (sessionToken, payload) => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/business/gst/declaration`,
        payload,
        { headers: getSessionHeaders(sessionToken) }
    );
};

export const apiVerifyPublicBank = async (sessionToken, accountNumber, ifsc) => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/bank/verify`,
        { accountNumber, ifsc },
        { headers: getSessionHeaders(sessionToken) }
    );
};

export const apiConfirmPublicPartnerDetails = async (sessionToken, payload) => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/bank/confirm-details`,
        payload,
        { headers: getSessionHeaders(sessionToken) }
    );
};

export const apiUploadPublicDocuments = async (sessionToken, formData) => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/documents`,
        formData,
        {
            headers: {
                ...getSessionHeaders(sessionToken),
                "Content-Type": "multipart/form-data",
            },
        }
    );
};

export const apiGeneratePublicAgreement = async (sessionToken) => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/agreement/generate`,
        {},
        { headers: getSessionHeaders(sessionToken) }
    );
};

export const apiDownloadPublicAgreement = async (sessionToken) => {
    return await axios.get(
        `${baseURL}/channel-partner-invitations/public/agreement/download`,
        {
            headers: getSessionHeaders(sessionToken),
            responseType: "blob",
        }
    );
};

export const apiStartPublicEsign = async (sessionToken, forceNew = false, redirectUrl = "") => {
    return await axios.post(
        `${baseURL}/channel-partner-invitations/public/esign/start`,
        { forceNew, redirectUrl },
        { headers: getSessionHeaders(sessionToken) }
    );
};

export const apiGetPublicActiveEsign = async (sessionToken) => {
    return await axios.get(
        `${baseURL}/channel-partner-invitations/public/esign/active`,
        { headers: getSessionHeaders(sessionToken) }
    );
};
