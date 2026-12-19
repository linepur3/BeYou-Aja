import { allPages } from './client';
import type { Product } from './types';

export const getProducts = () => allPages<Product>('/produk?status=aktif');
