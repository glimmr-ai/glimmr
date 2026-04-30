# Etsy Saree Integration Guide

## Overview
This integration adds the ability to display saree products from Etsy alongside Amazon products in the Glimmr app. Users can toggle saree recommendations on/off in the product recommendations page.

## Features Implemented

### 1. Backend Integration

#### Updated Files:
- **`backend/services/etsyProducts.js`**
  - Exported functions properly for use in other modules
  - `getSareeRecommendations()` - Fetches saree products based on style analysis
  - Uses RapidAPI to search Etsy for relevant sarees

- **`backend/routes/recommendations.js`**
  - Added new endpoint: `GET /api/recommendations/sarees/:sessionId`
  - Fetches saree recommendations from Etsy based on user's style analysis
  - Returns formatted saree products with Etsy links and images

### 2. Frontend Integration

#### Updated Files:
- **`frontend/app/results/[sessionId]/page.tsx`**
  - Added state management for sarees:
    - `showSarees` - Toggle state
    - `sareeProducts` - Stores fetched saree products
    - `isLoadingSarees` - Loading state
  
  - Added `handleToggleSarees()` function:
    - Fetches sarees from backend when toggle is turned on
    - Only fetches once (caches results)
    - Shows loading spinner during fetch
  
  - Added UI components:
    - Toggle checkbox with "👘 Show Sarees" label
    - Saree products grid display
    - Platform badges (Amazon/Etsy)
    - Product cards with images, prices, ratings, and tags

## How It Works

1. **User Analysis**: User uploads photos and gets style analysis
2. **Generate Recommendations**: User generates outfit and product recommendations
3. **Toggle Sarees**: User clicks "👘 Show Sarees" toggle on Products tab
4. **Fetch from Etsy**: App calls `/api/recommendations/sarees/:sessionId` endpoint
5. **Display Results**: Saree products appear in a separate section with Etsy badges

## Product Display Features

### Saree Cards Include:
- ✅ Product image from Etsy
- ✅ Product name and description
- ✅ Seller name
- ✅ Price in original currency
- ✅ Rating (if available)
- ✅ Product tags
- ✅ "Etsy" platform badge
- ✅ "👘 Saree" category badge
- ✅ Direct link to Etsy product page

## API Configuration

### Required Environment Variables:
```env
# RapidAPI Key for Etsy integration
RAPIDAPI_KEY=your_rapidapi_key_here
```

### Etsy API via RapidAPI:
The integration uses RapidAPI's Etsy search endpoints. You can subscribe to one of these:
- "Etsy API" by apimaker.io
- "Etsy Search and Details"
- Other Etsy search-capable APIs

Update `backend/services/etsyProducts.js` with your chosen API's host and endpoint details.

## Search Algorithm

The `getSareeRecommendations()` function intelligently builds search queries based on:
- **Style Profile**: Classic, Romantic, Dramatic, Boho, etc.
- **Color Palette**: Uses dominant colors from analysis
- **Season Type**: Summer/Spring → lightweight cotton, Winter/Autumn → silk
- **Gender**: Only shows sarees for female/non-binary users

## User Flow

```
┌─────────────────────┐
│ Upload Photos       │
└──────┬──────────────┘
       │
       ▼
┌─────────────────────┐
│ Style Analysis      │
└──────┬──────────────┘
       │
       ▼
┌─────────────────────┐
│ Generate            │
│ Recommendations     │
└──────┬──────────────┘
       │
       ▼
┌─────────────────────┐
│ View Products Tab   │
│ - Amazon Products   │
│ - Etsy Products     │
└──────┬──────────────┘
       │
       ▼
┌─────────────────────┐
│ Toggle "Show Sarees"│ ◄── NEW FEATURE
└──────┬──────────────┘
       │
       ▼
┌─────────────────────┐
│ Fetch Sarees from   │
│ Etsy via API        │
└──────┬──────────────┘
       │
       ▼
┌─────────────────────┐
│ Display Saree       │
│ Products with       │
│ Etsy Links          │
└─────────────────────┘
```

## Testing

### To test the integration:

1. **Start the backend**:
   ```bash
   cd backend
   npm start
   ```

2. **Start the frontend**:
   ```bash
   cd frontend
   npm run dev
   ```

3. **Test flow**:
   - Log in to the app
   - Upload photos and get analysis
   - Generate recommendations
   - Navigate to "Product Picks" tab
   - Click the "👘 Show Sarees" toggle
   - Verify sarees load and display correctly
   - Click on a saree card to verify it opens the Etsy product page

## Troubleshooting

### Sarees not loading?
- Check RAPIDAPI_KEY is set in `.env`
- Check console for API errors
- Verify RapidAPI subscription is active
- Check network tab for failed requests

### Wrong API host?
- Update `RAPIDAPI_HOST` in `backend/services/etsyProducts.js`
- Update `SEARCH_ENDPOINT` based on your API's documentation

### No sarees showing?
- Etsy API might not have results for the search query
- Try different style analysis inputs
- Check that gender is not set to 'male' (sarees only show for female/non-binary)

## Future Enhancements

Potential improvements:
- [ ] Add filters (price range, color, material)
- [ ] Add sorting options (price, rating, popularity)
- [ ] Save favorite sarees
- [ ] Affiliate link integration for Etsy
- [ ] Show more ethnic wear options (lehengas, salwar kameez)
- [ ] Virtual try-on for sarees

## File Changes Summary

### Backend:
1. `backend/services/etsyProducts.js` - Added named exports
2. `backend/routes/recommendations.js` - Added `/sarees/:sessionId` endpoint

### Frontend:
1. `frontend/app/results/[sessionId]/page.tsx` - Added toggle, fetch logic, and UI

### Configuration:
1. `.env` - Uses existing `RAPIDAPI_KEY`

## Notes

- The toggle only appears on the Products tab
- Sarees are fetched only once per session (cached in state)
- Loading spinner shows while fetching
- Toast notifications inform user of success/failure
- All products link to their respective platforms (Amazon/Etsy)
- Platform badges help users identify product sources
