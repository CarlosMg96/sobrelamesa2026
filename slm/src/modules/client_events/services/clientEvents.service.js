import axiosClientApi from '../../../app/api/httpClient';

export const searchClientEntitiesService = async (q = '') => {
  try {
    const { data } = await axiosClientApi.doGet('/client-events/search', {
      params: { q },
    });
    return data;
  } catch (error) {
    console.error('Error in searchClientEntitiesService:', error);
    throw error;
  }
};

export const getClientEventsService = async (clientId, params = {}) => {
  try {
    const { data } = await axiosClientApi.doGet(`/client-events/${clientId}/events`, {
      params,
    });
    return data;
  } catch (error) {
    console.error('Error in getClientEventsService:', error);
    throw error;
  }
};

export const getCompanyEventsService = async (companyId, params = {}) => {
  try {
    const { data } = await axiosClientApi.doGet(`/client-events/company/${companyId}/events`, {
      params,
    });
    return data;
  } catch (error) {
    console.error('Error in getCompanyEventsService:', error);
    throw error;
  }
};
