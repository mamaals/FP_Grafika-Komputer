export const formatPrice = (price) => 'Rp' + price.toLocaleString('id-ID');

export const productPhoto = (product) => import.meta.env.BASE_URL + 'camera-images/' + product.id + '.webp';
