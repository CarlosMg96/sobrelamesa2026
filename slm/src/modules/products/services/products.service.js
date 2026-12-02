import axiosClientApi from '../../../app/api/httpClient';
import { getAccessToken } from '../../../shared/utils/auth';
import { API_BASE_URL } from '../utils/productHelpers';

// =========================================================================
// Backwards-compatible functions used by Events (ProductSearchModal.jsx)
// =========================================================================
export const getProductCategoriesService = async () => {
    try {
        const { data } = await axiosClientApi.doGet('/products/categories');
        return data;
    } catch (error) {
        console.error('Error en getProductCategoriesService:', error);
        throw error;
    }
};

export const getProductsListService = async (params) => {
    try {
        const { data } = await axiosClientApi.doGet('/products/list', { params });
        return data;
    } catch (error) {
        console.error('Error en getProductsListService:', error);
        throw error;
    }
};

export const checkStockAvailabilityService = async (payload) => {
    try {
        const { data } = await axiosClientApi.doPost('/products/check-availability', payload);
        return data;
    } catch (error) {
        console.error('Error en checkStockAvailabilityService:', error);
        throw error;
    }
};

// =========================================================================
// Products Catalog CRUD, Stats, Export, Image, Duplicate, Stock & History
// =========================================================================
export const getProductStatisticsService = async () => {
    const { data } = await axiosClientApi.doGet('/products/statistics');
    return data;
};

export const getAllProductsExportService = async () => {
    const { data } = await axiosClientApi.doGet('/products/export');
    return data;
};

export const getProductByIdService = async (id) => {
    const { data } = await axiosClientApi.doGet(`/products/product/${id}`);
    return data;
};

export const createProductService = async (payload) => {
    const { data } = await axiosClientApi.doPost('/products/product', payload);
    return data;
};

export const updateProductService = async (id, payload) => {
    const { data } = await axiosClientApi.doPut(`/products/product/${id}`, payload);
    return data;
};

export const uploadProductImageService = async (productId, file, mode = 'edit') => {
    const token = getAccessToken();
    const res = await fetch(`${API_BASE_URL}/products/product/${productId}/image?mode=${encodeURIComponent(mode)}`, {
        method: 'POST',
        headers: {
            'Content-Type': file.type || 'image/jpeg',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: file,
    });
    const json = await res.json();
    if (!res.ok) {
        throw new Error(json?.message || 'Error al subir la imagen');
    }
    return json;
};

export const deleteProductService = async (id) => {
    const { data } = await axiosClientApi.doDelete(`/products/product/${id}`);
    return data;
};

export const duplicateProductService = async (id) => {
    const { data } = await axiosClientApi.doPost(`/products/product/${id}/duplicate`, {});
    return data;
};

export const changeProductStockService = async (id, payload) => {
    const { data } = await axiosClientApi.doPost(`/products/product/${id}/stock`, payload);
    return data;
};

export const getProductHistoryService = async (id) => {
    const { data } = await axiosClientApi.doGet(`/products/product/${id}/history`);
    return data;
};

// =========================================================================
// Product <-> Providers Relations
// =========================================================================
export const getProductProvidersService = async (productId) => {
    const { data } = await axiosClientApi.doGet(`/products/product/${productId}/providers`);
    return data;
};

export const upsertProductProviderService = async (productId, payload) => {
    const { data } = await axiosClientApi.doPost(`/products/product/${productId}/providers`, payload);
    return data;
};

export const deleteProductProviderService = async (provProdId) => {
    const { data } = await axiosClientApi.doDelete(`/products/product-provider/${provProdId}`);
    return data;
};

export const getProviderProductPriceService = async (productId, providerId) => {
    const { data } = await axiosClientApi.doGet(`/products/product/${productId || 0}/provider-price/${providerId}`);
    return data;
};

// =========================================================================
// Categories CRUD
// =========================================================================
export const createCategoryService = async (payload) => {
    const { data } = await axiosClientApi.doPost('/products/categories', payload);
    return data;
};

export const updateCategoryService = async (id, payload) => {
    const { data } = await axiosClientApi.doPut(`/products/categories/${id}`, payload);
    return data;
};

export const deleteCategoryService = async (id) => {
    const { data } = await axiosClientApi.doDelete(`/products/categories/${id}`);
    return data;
};

// =========================================================================
// Subcategories CRUD
// =========================================================================
export const getProductSubcategoriesService = async () => {
    const { data } = await axiosClientApi.doGet('/products/subcategories');
    return data;
};

export const createSubcategoryService = async (payload) => {
    const { data } = await axiosClientApi.doPost('/products/subcategories', payload);
    return data;
};

export const updateSubcategoryService = async (id, payload) => {
    const { data } = await axiosClientApi.doPut(`/products/subcategories/${id}`, payload);
    return data;
};

export const deleteSubcategoryService = async (id) => {
    const { data } = await axiosClientApi.doDelete(`/products/subcategories/${id}`);
    return data;
};

// =========================================================================
// Providers (Empresas) CRUD & Solvers
// =========================================================================
export const getProvidersService = async (params) => {
    const { data } = await axiosClientApi.doGet('/products/providers', { params });
    return data;
};

export const createProviderService = async (payload) => {
    const { data } = await axiosClientApi.doPost('/products/providers', payload);
    return data;
};

export const updateProviderService = async (id, payload) => {
    const { data } = await axiosClientApi.doPut(`/products/providers/${id}`, payload);
    return data;
};

export const deleteProviderService = async (id) => {
    const { data } = await axiosClientApi.doDelete(`/products/providers/${id}`);
    return data;
};

export const getProductSolversService = async () => {
    const { data } = await axiosClientApi.doGet('/products/solvers');
    return data;
};
