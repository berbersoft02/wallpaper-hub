import { NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';
import wallpapersData from '@/app/data/wallpapers.json';
import {
  buildCatalogApiResponse,
  buildStaticFallbackCatalog,
  type CloudinaryAssetResource,
} from '@/lib/wallpapers';

export const revalidate = 3600;

const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
const apiKey = process.env.CLOUDINARY_API_KEY;
const apiSecret = process.env.CLOUDINARY_API_SECRET;

cloudinary.config({
  cloud_name: cloudName,
  api_key: apiKey,
  api_secret: apiSecret,
});

interface CloudinarySearchResponse {
  resources: CloudinaryAssetResource[];
  next_cursor?: string;
}

const CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=59',
};

async function fetchAllCloudinaryFolder(
  expression: string,
  sortByPublicId = false
): Promise<CloudinaryAssetResource[]> {
  let resources: CloudinaryAssetResource[] = [];
  let nextCursor: string | undefined = undefined;

  do {
    let query = cloudinary.search.expression(expression).max_results(500);
    if (sortByPublicId) {
      query = query.sort_by('public_id', 'desc');
    }
    if (nextCursor) {
      query = query.next_cursor(nextCursor);
    }

    const result: CloudinarySearchResponse = await query.execute();
    resources = resources.concat(result.resources);
    nextCursor = result.next_cursor;
  } while (nextCursor);

  return resources;
}

export async function GET() {
  if (!cloudName || !apiKey || !apiSecret) {
    console.warn('Cloudinary credentials not configured; serving static catalog fallback');
    return NextResponse.json(
      buildStaticFallbackCatalog(wallpapersData.characters),
      { headers: CACHE_HEADERS }
    );
  }

  try {
    const [allResources, pfpsResources] = await Promise.all([
      fetchAllCloudinaryFolder('folder:wallpapers/*', true),
      fetchAllCloudinaryFolder('folder:pfps/*'),
    ]);

    return NextResponse.json(
      buildCatalogApiResponse(
        allResources,
        pfpsResources,
        wallpapersData.characters
      ),
      { headers: CACHE_HEADERS }
    );
  } catch (error) {
    console.error('Cloudinary API error, serving static catalog fallback:', error);
    return NextResponse.json(
      buildStaticFallbackCatalog(wallpapersData.characters),
      { headers: CACHE_HEADERS }
    );
  }
}
