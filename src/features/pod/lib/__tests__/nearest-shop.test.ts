import { apiGet } from '@/lib/api-client';
import { ShopService } from '@/services/shop-service';

jest.mock('@/lib/api-client', () => ({ ...jest.requireActual('@/lib/api-client'), apiGet: jest.fn() }));

describe('ShopService.nearest', () => {
  it('asks for the product near a rounded place, and passes on that no shop was found', async () => {
    jest.mocked(apiGet).mockResolvedValue(null);
    await expect(ShopService.nearest('token', 'tshirts', { lat: 17.448612, lng: 78.390849 })).resolves.toBeNull();
    expect(apiGet).toHaveBeenCalledWith('/v1/pod/shops/nearest?product=tshirts&lat=17.4486&lng=78.3908', 'token');
  });
});
