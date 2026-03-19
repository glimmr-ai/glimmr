import axios from 'axios';

/**
 * Search YouTube for tutorial videos
 * Uses YouTube Data API v3
 */
export async function searchYouTubeTutorials(query, maxResults = 3) {
  // Use YouTube-specific API key first, fall back to Places key only if YouTube key is not set
  const apiKey = process.env.YOUTUBE_API_KEY || process.env.GOOGLE_PLACES_API_KEY;

  if (!apiKey) {
    console.warn('⚠️ YouTube API key not configured, returning default tutorials');
    return null;
  }

  try {
    console.log(`🔍 Searching YouTube for: "${query}"`);

    const response = await axios.get('https://www.googleapis.com/youtube/v3/search', {
      params: {
        part: 'snippet',
        q: query,
        type: 'video',
        maxResults: maxResults,
        key: apiKey,
        videoDuration: 'medium', // 4-20 minutes
        videoDefinition: 'any',
        relevanceLanguage: 'en',
        safeSearch: 'strict',
        order: 'relevance'
      }
    });

    if (!response.data.items || response.data.items.length === 0) {
      console.log('   No videos found');
      return null;
    }

    // Get video details (duration, view count, status, etc.)
    const videoIds = response.data.items.map(item => item.id.videoId).join(',');
    const detailsResponse = await axios.get('https://www.googleapis.com/youtube/v3/videos', {
      params: {
        part: 'contentDetails,statistics,status',
        id: videoIds,
        key: apiKey
      }
    });

    const videosWithDetails = response.data.items
      .map(item => {
        const details = detailsResponse.data.items.find(d => d.id === item.id.videoId);

        // Skip videos that aren't publicly available
        if (!details) {
          console.log(`   ⚠️ Video ${item.id.videoId} not found in details response (possibly deleted)`);
          return null;
        }

        // Check if video is embeddable and public
        const status = details.status || {};
        if (status.privacyStatus !== 'public' || status.embeddable === false) {
          console.log(`   ⚠️ Video ${item.id.videoId} is not public/embeddable`);
          return null;
        }

        // Parse ISO 8601 duration (PT15M30S -> 15:30)
        let duration = 'N/A';
        if (details?.contentDetails?.duration) {
          const match = details.contentDetails.duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
          if (match) {
            const hours = parseInt(match[1] || 0);
            const minutes = parseInt(match[2] || 0);
            const seconds = parseInt(match[3] || 0);

            if (hours > 0) {
              duration = `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            } else {
              duration = `${minutes}:${seconds.toString().padStart(2, '0')}`;
            }
          }
        }

        return {
          title: item.snippet.title,
          url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
          channel: item.snippet.channelTitle,
          description: item.snippet.description,
          duration: duration,
          thumbnail: item.snippet.thumbnails.medium?.url || item.snippet.thumbnails.default?.url,
          viewCount: details?.statistics?.viewCount || 0
        };
      })
      .filter(video => video !== null); // Remove unavailable videos

    console.log(`   ✅ Found ${videosWithDetails.length} available videos`);
    return videosWithDetails;

  } catch (error) {
    console.error('❌ YouTube search error:', error.response?.data || error.message);
    return null;
  }
}

/**
 * Get henna tutorial videos based on skill level and style
 */
export async function getHennaTutorials(skillLevel, culturalStyle = '', patterns = []) {
  const queries = [];

  // Build search queries based on skill level and style
  if (skillLevel === 'beginner') {
    queries.push(
      'easy beginner mehndi henna design tutorial',
      'simple henna design step by step for beginners',
      'how to apply henna for first time beginners'
    );
  } else if (skillLevel === 'intermediate') {
    if (culturalStyle.toLowerCase().includes('arabic')) {
      queries.push(
        'arabic mehndi design tutorial intermediate',
        'gulf style henna design tutorial'
      );
    } else if (culturalStyle.toLowerCase().includes('indian') || culturalStyle.toLowerCase().includes('pakistani')) {
      queries.push(
        'indian mehndi design tutorial intermediate',
        'pakistani bridal henna design'
      );
    } else {
      queries.push(
        'intermediate mehndi design tutorial',
        'mehndi henna design with details'
      );
    }
  } else {
    // Advanced
    if (culturalStyle.toLowerCase().includes('bridal')) {
      queries.push(
        'full hand bridal mehndi design tutorial',
        'dulhan henna design full coverage',
        'bridal mehndi with portraits tutorial'
      );
    } else if (culturalStyle.toLowerCase().includes('arabic')) {
      queries.push(
        'advanced arabic mehndi design',
        'professional gulf henna design tutorial'
      );
    } else if (culturalStyle.toLowerCase().includes('rajasthani')) {
      queries.push(
        'rajasthani bridal mehndi full hand',
        'traditional rajasthani henna peacock design'
      );
    } else {
      queries.push(
        'advanced mehndi design tutorial',
        'intricate henna design professional',
        'bridal mehndi design full hand tutorial'
      );
    }
  }

  // Add pattern-specific queries if available
  if (patterns && patterns.length > 0) {
    const patternQuery = `henna mehndi ${patterns[0]} design tutorial`;
    queries.push(patternQuery);
  }

  // Search for videos using the first 2-3 queries
  const searchPromises = queries.slice(0, 3).map(query => searchYouTubeTutorials(query, 1));
  const results = await Promise.all(searchPromises);

  // Flatten and filter out null results
  const allVideos = results
    .filter(r => r && r.length > 0)
    .flat()
    .filter((video, index, self) =>
      // Remove duplicates by video ID
      index === self.findIndex(v => v.url === video.url)
    );

  return allVideos.slice(0, 3); // Return top 3 unique videos
}
