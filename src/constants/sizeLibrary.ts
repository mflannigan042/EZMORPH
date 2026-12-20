/**
 * The destination library: every platform, marketplace, print and screen format a person can pick
 * instead of typing pixels. Pure data with no imports, so tests can read it directly.
 *
 * Sizes here are written from each platform's public guidance and are NOT marked "checked": the
 * Size tab says "Not yet compared" until someone reads the platform's own help page and adds a
 * date (see docs/DECISIONS.md). Print sizes assume 300 dpi unless the name says another dpi.
 * Pixel sizes stay inside 64 to 4096, the same limits as Custom size.
 */

/** One size: [name inside its group, width, height]. */
export type LibrarySize = readonly [item: string, width: number, height: number];

export type LibraryGroup = {
  /** Shown as a chip and used as the preset's `group`. */
  group: string;
  /** Other names people search for this destination by. */
  also?: readonly string[];
  /** Where to re-check the sizes. */
  help: string;
  sizes: readonly LibrarySize[];
};

export type LibraryCategory = { id: string; label: string; groups: readonly LibraryGroup[] };

export const LIBRARY: readonly LibraryCategory[] = [
  {
    id: 'social',
    label: 'Social',
    groups: [
      {
        group: 'Instagram',
        also: ['IG', 'Reels', 'Stories'],
        help: 'https://help.instagram.com',
        sizes: [
          ['Reel', 1080, 1920],
          ['Carousel Slide (Square)', 1080, 1080],
          ['Carousel Slide (Portrait)', 1080, 1350],
          ['Story Highlight Cover', 1080, 1920],
        ],
      },
      {
        group: 'Facebook',
        also: ['FB', 'Meta'],
        help: 'https://www.facebook.com/business/help',
        sizes: [
          ['Cover Photo (Classic)', 851, 315],
          ['Cover Video', 820, 462],
          ['Portrait Post', 1080, 1350],
          ['Reel', 1080, 1920],
          ['Link Ad', 1200, 628],
          ['Profile Photo (Large)', 320, 320],
        ],
      },
      {
        group: 'TikTok',
        also: ['Reels', 'Shorts', 'Story'],
        help: 'https://support.tiktok.com',
        sizes: [
          ['Video Cover', 1080, 1920],
          ['Shop Product Image', 1200, 1200],
          ['Landscape Video Frame', 1920, 1080],
          ['Square Video Frame', 1080, 1080],
        ],
      },
      {
        group: 'X',
        also: ['Twitter', 'Tweet'],
        help: 'https://help.x.com',
        sizes: [
          ['Post Image 16:9', 1200, 675],
          ['Large Link Card', 1200, 628],
          ['Summary Card', 800, 418],
          ['Square Post', 1080, 1080],
          ['Portrait Post', 1080, 1350],
        ],
      },
      {
        group: 'LinkedIn',
        also: ['LI'],
        help: 'https://www.linkedin.com/help/linkedin',
        sizes: [
          ['Portrait Post', 1080, 1350],
          ['Article Cover', 1200, 644],
          ['Company Logo', 300, 300],
          ['Event Cover', 1600, 900],
          ['Life Tab Banner', 1128, 376],
        ],
      },
      {
        group: 'Pinterest',
        also: ['Pin'],
        help: 'https://help.pinterest.com',
        sizes: [
          ['Profile Photo', 800, 800],
          ['Board Cover', 600, 600],
          ['Idea Pin', 1080, 1920],
          ['Large Pin', 1200, 1800],
        ],
      },
      {
        group: 'Snapchat',
        also: ['Snap', 'Spotlight'],
        help: 'https://help.snapchat.com',
        sizes: [
          ['Spotlight', 1080, 1920],
          ['Geofilter', 1080, 2340],
          ['Profile Photo', 320, 320],
        ],
      },
      {
        group: 'Threads',
        help: 'https://help.instagram.com',
        sizes: [
          ['Profile Photo', 640, 640],
          ['Portrait Post', 1440, 1800],
          ['Square Post', 1080, 1080],
        ],
      },
      {
        group: 'Reddit',
        help: 'https://support.reddithelp.com',
        sizes: [
          ['Community Icon', 256, 256],
          ['Community Banner', 1280, 384],
          ['Post Image', 1200, 628],
          ['Avatar', 256, 256],
        ],
      },
      {
        group: 'Tumblr',
        help: 'https://help.tumblr.com',
        sizes: [
          ['Avatar', 128, 128],
          ['Header', 3000, 1055],
        ],
      },
      {
        group: 'Mastodon',
        help: 'https://docs.joinmastodon.org',
        sizes: [
          ['Avatar', 400, 400],
          ['Header', 1500, 500],
        ],
      },
      {
        group: 'Bluesky',
        help: 'https://bsky.social',
        sizes: [
          ['Avatar', 1000, 1000],
          ['Banner', 3000, 1000],
        ],
      },
      {
        group: 'Telegram',
        help: 'https://telegram.org',
        sizes: [
          ['Profile Photo', 640, 640],
          ['Sticker', 512, 512],
          ['Story', 1080, 1920],
        ],
      },
      {
        group: 'WhatsApp',
        also: ['WA'],
        help: 'https://faq.whatsapp.com',
        sizes: [
          ['Status', 1080, 1920],
          ['Group Icon', 500, 500],
          ['Channel Icon', 640, 640],
          ['Sticker', 512, 512],
        ],
      },
      {
        group: 'Discord',
        help: 'https://support.discord.com',
        sizes: [
          ['Avatar', 128, 128],
          ['Emoji', 128, 128],
          ['Sticker', 320, 320],
          ['Role Icon', 64, 64],
          ['Invite Splash', 1920, 1080],
          ['Profile Banner', 600, 240],
        ],
      },
      {
        group: 'Slack',
        help: 'https://slack.com/help',
        sizes: [
          ['Emoji', 128, 128],
          ['Profile Photo', 512, 512],
          ['Workspace Icon', 512, 512],
        ],
      },
      {
        group: 'Microsoft Teams',
        also: ['Teams'],
        help: 'https://support.microsoft.com',
        sizes: [
          ['Profile Photo', 648, 648],
          ['Meeting Background', 1920, 1080],
          ['App Icon', 192, 192],
        ],
      },
      {
        group: 'Zoom',
        help: 'https://support.zoom.com',
        sizes: [
          ['Virtual Background', 1920, 1080],
          ['Profile Photo', 400, 400],
        ],
      },
    ],
  },
  {
    id: 'video',
    label: 'Video & streaming',
    groups: [
      {
        group: 'YouTube',
        also: ['YT', 'Shorts'],
        help: 'https://support.google.com/youtube',
        sizes: [
          ['Thumbnail 4K', 3840, 2160],
          ['Community Post', 1080, 1080],
          ['End Screen', 1280, 720],
          ['Full HD Frame', 1920, 1080],
          ['4K Frame', 3840, 2160],
          ['Watermark', 150, 150],
        ],
      },
      {
        group: 'Twitch',
        help: 'https://help.twitch.tv',
        sizes: [
          ['Profile Photo', 800, 800],
          ['Emote', 112, 112],
          ['Panel', 320, 160],
          ['Video Thumbnail', 1280, 720],
        ],
      },
      {
        group: 'Kick',
        help: 'https://kick.com',
        sizes: [
          ['Profile Picture', 800, 800],
          ['Stream Thumbnail', 1280, 720],
        ],
      },
      {
        group: 'Vimeo',
        help: 'https://help.vimeo.com',
        sizes: [
          ['Thumbnail', 1920, 1080],
          ['Portrait Frame', 1080, 1920],
        ],
      },
    ],
  },
  {
    id: 'music',
    label: 'Music & podcasts',
    groups: [
      {
        group: 'Spotify',
        help: 'https://support.spotify.com',
        sizes: [
          ['Playlist Cover', 640, 640],
          ['Artist Header', 2660, 1140],
          ['Artist Profile', 750, 750],
          ['Canvas Loop', 1080, 1920],
          ['Podcast Cover', 3000, 3000],
        ],
      },
      {
        group: 'Apple Music',
        help: 'https://artists.apple.com',
        sizes: [
          ['Artist Image', 2400, 2400],
          ['Playlist Cover', 1600, 1600],
          ['Album Cover', 3000, 3000],
        ],
      },
      {
        group: 'Amazon Music',
        help: 'https://artists.amazonmusic.com',
        sizes: [['Album Art', 3000, 3000]],
      },
      {
        group: 'SoundCloud',
        help: 'https://help.soundcloud.com',
        sizes: [
          ['Profile Photo', 800, 800],
          ['Header', 2480, 520],
          ['Track Artwork', 800, 800],
        ],
      },
      {
        group: 'Bandcamp',
        help: 'https://get.bandcamp.help',
        sizes: [
          ['Album Art', 1400, 1400],
          ['Page Header', 975, 180],
        ],
      },
      {
        group: 'Apple Podcasts',
        also: ['Podcast'],
        help: 'https://podcasters.apple.com',
        sizes: [['Show Art', 3000, 3000]],
      },
    ],
  },
  {
    id: 'creators',
    label: 'Creators & events',
    groups: [
      {
        group: 'Patreon',
        help: 'https://support.patreon.com',
        sizes: [
          ['Profile Photo', 256, 256],
          ['Cover Photo', 1600, 400],
        ],
      },
      {
        group: 'Substack',
        help: 'https://support.substack.com',
        sizes: [
          ['Publication Logo', 1024, 1024],
          ['Post Cover', 1456, 1048],
        ],
      },
      {
        group: 'Medium',
        help: 'https://help.medium.com',
        sizes: [['Story Header', 1500, 750]],
      },
      {
        group: 'Gumroad',
        help: 'https://help.gumroad.com',
        sizes: [
          ['Product Cover', 1280, 720],
          ['Product Thumbnail', 600, 600],
        ],
      },
      {
        group: 'Online courses',
        also: ['Teachable', 'Kajabi', 'Thinkific', 'Udemy'],
        help: 'https://support.teachable.com',
        sizes: [
          ['Course Thumbnail', 1280, 720],
          ['Course Banner', 1920, 1080],
        ],
      },
      {
        group: 'Kindle',
        also: ['Book cover', 'KDP', 'Amazon'],
        help: 'https://kdp.amazon.com/en_US/help',
        sizes: [['Ebook Cover', 1600, 2560]],
      },
      {
        group: 'Product Hunt',
        help: 'https://help.producthunt.com',
        sizes: [
          ['Gallery Image', 1270, 760],
          ['Thumbnail', 240, 240],
        ],
      },
      {
        group: 'GoFundMe',
        help: 'https://support.gofundme.com',
        sizes: [['Campaign Photo', 1280, 720]],
      },
      {
        group: 'Kickstarter',
        help: 'https://help.kickstarter.com',
        sizes: [['Project Image', 1024, 576]],
      },
      {
        group: 'Eventbrite',
        help: 'https://www.eventbrite.com/help',
        sizes: [['Event Image', 2160, 1080]],
      },
      {
        group: 'Meetup',
        help: 'https://help.meetup.com',
        sizes: [['Group Photo', 1280, 720]],
      },
      {
        group: 'Email & newsletter',
        also: ['Mailchimp', 'beehiiv', 'Kit', 'Newsletter'],
        help: 'https://mailchimp.com/help',
        sizes: [
          ['Header', 600, 200],
          ['Banner', 1200, 400],
          ['Hero Image', 1200, 628],
          ['Square Block', 600, 600],
        ],
      },
    ],
  },
  {
    id: 'shops',
    label: 'Shops & marketplaces',
    groups: [
      {
        group: 'Amazon',
        also: ['Seller', 'FBA'],
        help: 'https://sellercentral.amazon.com',
        sizes: [
          ['A+ Content Banner', 970, 600],
          ['Brand Store Hero', 3000, 600],
          ['Zoom Image', 2560, 2560],
        ],
      },
      {
        group: 'eBay',
        help: 'https://www.ebay.com/help',
        sizes: [['Store Header', 1200, 270]],
      },
      {
        group: 'Etsy',
        help: 'https://help.etsy.com',
        sizes: [
          ['Square Listing Photo', 2000, 2000],
          ['Portrait Listing Photo', 2025, 2700],
          ['Mini Banner', 1600, 213],
          ['Order Receipt Banner', 760, 100],
        ],
      },
      {
        group: 'Shopify',
        help: 'https://help.shopify.com',
        sizes: [
          ['Hero Banner', 1920, 1080],
          ['Collection Image', 1024, 1024],
          ['Portrait Product Image', 1638, 2048],
          ['Social Sharing Image', 1200, 628],
        ],
      },
      { group: 'Poshmark', help: 'https://support.poshmark.com', sizes: [] },
      { group: 'Depop', help: 'https://www.depop.com/help', sizes: [] },
      { group: 'Mercari', help: 'https://help.mercari.com', sizes: [] },
      { group: 'Walmart', help: 'https://seller.walmart.com', sizes: [] },
      {
        group: 'WooCommerce',
        help: 'https://woocommerce.com/document',
        sizes: [
          ['Product Image', 1000, 1000],
          ['Product Thumbnail', 300, 300],
        ],
      },
      {
        group: 'Fiverr',
        help: 'https://support.fiverr.com',
        sizes: [['Gig Image', 1280, 769]],
      },
      {
        group: 'Upwork',
        help: 'https://support.upwork.com',
        sizes: [['Profile Photo', 400, 400]],
      },
    ],
  },
  {
    id: 'travel',
    label: 'Travel, food & local',
    groups: [
      {
        group: 'Airbnb',
        also: ['Vrbo', 'Listing', 'Rental'],
        help: 'https://www.airbnb.com/help',
        sizes: [['Listing Photo (3:2)', 1920, 1280]],
      },
      {
        group: 'Booking.com',
        also: ['Hotel', 'Expedia'],
        help: 'https://partner.booking.com',
        sizes: [['Property Photo', 2048, 1536]],
      },
      {
        group: 'Google Business',
        also: ['Google Maps', 'Business Profile'],
        help: 'https://support.google.com/business',
        sizes: [
          ['Logo', 720, 720],
          ['Cover Photo', 1024, 576],
          ['Business Photo', 1200, 900],
        ],
      },
      {
        group: 'Real estate',
        also: ['Realtor', 'Zillow', 'Redfin', 'Listing', 'Home'],
        help: 'https://support.realtor.com',
        sizes: [
          ['Listing Photo', 1600, 1200],
          ['Listing Cover', 1920, 1080],
        ],
      },
      {
        group: 'Food & restaurants',
        also: ['DoorDash', 'Uber Eats', 'Grubhub', 'OpenTable', 'Yelp', 'Square', 'Toast', 'Menu'],
        help: 'https://merchants.doordash.com',
        sizes: [
          ['Menu Item Photo', 1200, 900],
          ['Restaurant Cover', 1920, 1080],
          ['Square Menu Photo', 1000, 1000],
        ],
      },
      {
        group: 'Tinder',
        also: ['Dating', 'Bumble'],
        help: 'https://www.help.tinder.com',
        sizes: [['Profile Photo', 640, 800]],
      },
      {
        group: 'Hinge',
        also: ['Dating'],
        help: 'https://help.hinge.co',
        sizes: [['Profile Photo', 1080, 1440]],
      },
    ],
  },
  {
    id: 'web',
    label: 'Web & design',
    groups: [
      {
        group: 'WordPress',
        also: ['Blog', 'Gravatar'],
        help: 'https://wordpress.com/support',
        sizes: [
          ['Featured Image', 1200, 628],
          ['Hero Header', 1920, 1080],
          ['Site Icon', 512, 512],
          ['Gravatar', 512, 512],
        ],
      },
      {
        group: 'Squarespace',
        help: 'https://support.squarespace.com',
        sizes: [
          ['Banner Image', 2500, 1500],
          ['Social Image', 1200, 630],
        ],
      },
      {
        group: 'Website',
        also: ['Wix', 'Webflow', 'Ghost', 'Hero', 'Banner'],
        help: 'https://developer.mozilla.org/docs/Learn/HTML/Multimedia_and_embedding/Responsive_images',
        sizes: [
          ['Hero Banner', 1920, 1080],
          ['Wide Banner', 2560, 1440],
          ['Blog Thumbnail', 1200, 800],
          ['Social Share Image', 1200, 630],
        ],
      },
      {
        group: 'Link preview',
        also: ['Open Graph', 'OG image', 'Card'],
        help: 'https://ogp.me',
        sizes: [
          ['Open Graph', 1200, 630],
          ['Large Summary Card', 1200, 675],
          ['Square Preview', 600, 600],
        ],
      },
      {
        group: 'Favicon',
        also: ['Icon', 'PWA', 'Apple touch'],
        help: 'https://developers.google.com/search/docs/appearance/favicon-in-search',
        sizes: [
          ['Google Search Favicon', 96, 96],
          ['Apple Touch Icon', 180, 180],
          ['PWA Icon 192', 192, 192],
          ['PWA Icon 512', 512, 512],
          ['Windows Tile', 270, 270],
          ['Large Favicon', 256, 256],
        ],
      },
      {
        group: 'Display ads',
        also: ['Banner ads', 'IAB', 'Google Ads', 'AdSense'],
        help: 'https://support.google.com/google-ads',
        sizes: [
          ['Medium Rectangle', 300, 250],
          ['Large Rectangle', 336, 280],
          ['Leaderboard', 728, 90],
          ['Half Page', 300, 600],
          ['Large Mobile Banner', 320, 100],
          ['Wide Skyscraper', 160, 600],
          ['Billboard', 970, 250],
          ['Large Leaderboard', 970, 90],
          ['Square', 250, 250],
          ['Small Square', 200, 200],
          ['Responsive Landscape', 1200, 628],
          ['Responsive Square', 1200, 1200],
          ['Responsive Portrait', 960, 1200],
          ['Landscape Logo', 1200, 300],
        ],
      },
      {
        group: 'Figma',
        help: 'https://help.figma.com',
        sizes: [
          ['Community Cover', 1920, 960],
          ['Plugin Icon', 128, 128],
        ],
      },
      {
        group: 'Notion',
        help: 'https://www.notion.com/help',
        sizes: [
          ['Page Cover', 1500, 600],
          ['Page Icon', 280, 280],
        ],
      },
      {
        group: 'Behance',
        help: 'https://help.behance.net',
        sizes: [
          ['Project Cover', 808, 632],
          ['Project Image', 1400, 788],
        ],
      },
      {
        group: 'Dribbble',
        help: 'https://help.dribbble.com',
        sizes: [
          ['Shot', 1600, 1200],
          ['Profile Avatar', 400, 400],
        ],
      },
      {
        group: 'GitHub',
        help: 'https://docs.github.com',
        sizes: [
          ['Social Preview', 1280, 640],
          ['Profile Picture', 500, 500],
        ],
      },
      {
        group: 'GitLab',
        help: 'https://docs.gitlab.com',
        sizes: [['Project Avatar', 192, 192]],
      },
    ],
  },
  {
    id: 'slides',
    label: 'Slides',
    groups: [
      {
        group: 'Canva',
        help: 'https://www.canva.com/help',
        sizes: [
          ['Presentation 16:9', 1920, 1080],
          ['Presentation 4:3', 1024, 768],
          ['A4 Document', 794, 1123],
        ],
      },
      {
        group: 'PowerPoint',
        help: 'https://support.microsoft.com',
        sizes: [
          ['Widescreen', 1920, 1080],
          ['Standard 4:3', 1024, 768],
        ],
      },
      {
        group: 'Google Slides',
        help: 'https://support.google.com/docs',
        sizes: [
          ['Widescreen 16:9', 1920, 1080],
          ['Standard 4:3', 1440, 1080],
        ],
      },
      {
        group: 'Keynote',
        help: 'https://support.apple.com',
        sizes: [
          ['Widescreen', 1920, 1080],
          ['Standard 4:3', 1024, 768],
        ],
      },
      {
        group: 'Slide decks',
        also: ['Pitch', 'Prezi', 'Visme', 'Gamma', 'Presentation'],
        help: 'https://support.microsoft.com',
        sizes: [
          ['Widescreen 16:9', 1920, 1080],
          ['Standard 4:3', 1440, 1080],
          ['Portrait Slide', 1080, 1920],
        ],
      },
    ],
  },
  {
    id: 'games',
    label: 'Games & apps',
    groups: [
      {
        group: 'Roblox',
        help: 'https://create.roblox.com/docs',
        sizes: [
          ['Experience Icon', 512, 512],
          ['Experience Thumbnail', 1920, 1080],
          ['Badge Icon', 512, 512],
          ['Game Pass Icon', 512, 512],
          ['Shirt Template', 585, 559],
        ],
      },
      {
        group: 'Steam',
        help: 'https://partner.steamgames.com/doc',
        sizes: [
          ['Header Capsule', 920, 430],
          ['Small Capsule', 462, 174],
          ['Main Capsule', 1232, 706],
          ['Vertical Capsule', 748, 896],
          ['Page Background', 1438, 810],
          ['Library Capsule', 600, 900],
          ['Library Hero', 3840, 1240],
          ['Library Logo', 1280, 720],
          ['Store Screenshot', 1920, 1080],
          ['Community Icon', 184, 184],
        ],
      },
      {
        group: 'itch.io',
        help: 'https://itch.io/docs',
        sizes: [
          ['Cover Image', 630, 500],
          ['Screenshot', 1280, 720],
        ],
      },
      {
        group: 'Unity Asset Store',
        also: ['Unity'],
        help: 'https://docs.unity3d.com',
        sizes: [
          ['Icon', 160, 160],
          ['Card', 420, 280],
          ['Cover', 1950, 1300],
          ['Social Image', 1200, 630],
        ],
      },
      {
        group: 'App Store',
        also: ['iOS', 'Apple', 'iPhone', 'iPad'],
        help: 'https://developer.apple.com/help/app-store-connect',
        sizes: [
          ['App Icon', 1024, 1024],
          ['iPhone 6.9 in Screenshot', 1320, 2868],
          ['iPhone 6.5 in Screenshot', 1284, 2778],
          ['iPad 13 in Screenshot', 2064, 2752],
          ['iPad 12.9 in Screenshot', 2048, 2732],
          ['Mac Screenshot', 2880, 1800],
          ['Apple Watch Screenshot', 410, 502],
        ],
      },
      {
        group: 'Google Play',
        also: ['Android', 'Play Store'],
        help: 'https://support.google.com/googleplay/android-developer',
        sizes: [
          ['App Icon', 512, 512],
          ['Feature Graphic', 1024, 500],
          ['Phone Screenshot', 1080, 1920],
          ['7 in Tablet Screenshot', 1200, 1920],
          ['10 in Tablet Screenshot', 1600, 2560],
        ],
      },
      {
        group: 'Chrome Web Store',
        also: ['Extension'],
        help: 'https://developer.chrome.com/docs/webstore',
        sizes: [
          ['Extension Icon', 128, 128],
          ['Small Promo Tile', 440, 280],
          ['Marquee Promo', 1400, 560],
          ['Screenshot', 1280, 800],
        ],
      },
      {
        group: 'Microsoft Store',
        also: ['Windows'],
        help: 'https://learn.microsoft.com/windows/apps',
        sizes: [
          ['App Tile', 300, 300],
          ['Desktop Screenshot', 1366, 768],
          ['Super Hero Art', 1920, 1080],
          ['Poster Art', 720, 1080],
          ['Box Art', 1080, 1080],
        ],
      },
    ],
  },
  {
    id: 'print',
    label: 'Print & ID',
    groups: [
      {
        group: 'Print',
        also: ['Photo print', 'Poster', 'Card', 'Postcard'],
        help: 'https://en.wikipedia.org/wiki/Photographic_print_sizes',
        sizes: [
          ['3.5×5 in', 1050, 1500],
          ['4×4 in', 1200, 1200],
          ['4×6 in Portrait', 1200, 1800],
          ['5×7 in Portrait', 1500, 2100],
          ['6×6 in', 1800, 1800],
          ['8×8 in', 2400, 2400],
          ['Letter 8.5×11 in', 2550, 3300],
          ['A6', 1240, 1748],
          ['A3 (200 dpi)', 2339, 3307],
          ['Wallet 2×3 in', 600, 900],
          ['Postcard 4×6 in with bleed', 1275, 1875],
          ['Business Card 3.5×2 in', 1050, 600],
          ['Poster 18×24 in (150 dpi)', 2700, 3600],
          ['Poster 24×36 in (100 dpi)', 2400, 3600],
          ['T-shirt Print 12×16 in (200 dpi)', 2400, 3200],
          ['Sticker 3×3 in', 900, 900],
        ],
      },
      {
        group: 'ID & passport',
        also: ['Visa', 'Passport photo', 'Driver licence', 'ID photo'],
        help: 'https://travel.state.gov/content/travel/en/passports/how-apply/photos.html',
        sizes: [
          ['US Passport and Visa 2×2 in', 600, 600],
          ['UK Passport 35×45 mm', 413, 531],
          ['EU / Schengen 35×45 mm', 413, 531],
          ['Canada Passport 50×70 mm', 591, 827],
          ['India Passport and Visa 2×2 in', 600, 600],
          ['China Passport 33×48 mm', 390, 567],
          ['Australia Passport 35×45 mm', 413, 531],
          ['Japan Passport 35×45 mm', 413, 531],
          ['Brazil Passport 5×7 cm', 591, 827],
          ['South Korea Passport 35×45 mm', 413, 531],
        ],
      },
    ],
  },
  {
    id: 'screens',
    label: 'Screens & ratios',
    groups: [
      {
        group: 'Screens',
        also: ['Wallpaper', 'Lock screen', 'Desktop'],
        help: 'https://developer.apple.com/design/human-interface-guidelines',
        sizes: [
          ['iPhone Pro Wallpaper', 1179, 2556],
          ['iPhone Pro Max Wallpaper', 1290, 2796],
          ['iPad Wallpaper', 2048, 2732],
          ['Android Tablet Wallpaper', 1600, 2560],
          ['Mac Wallpaper', 2560, 1600],
          ['Desktop QHD', 2560, 1440],
          ['Ultrawide', 3440, 1440],
        ],
      },
      {
        group: 'Resolutions',
        also: ['HD', 'Full HD', '4K', '720p', '1080p'],
        help: 'https://en.wikipedia.org/wiki/Display_resolution',
        sizes: [
          ['SD 4:3', 640, 480],
          ['HD 720p', 1280, 720],
          ['Full HD 1080p', 1920, 1080],
          ['QHD 1440p', 2560, 1440],
          ['4K UHD', 3840, 2160],
          ['Vertical Full HD', 1080, 1920],
        ],
      },
      {
        group: 'Aspect ratios',
        also: ['Ratio', 'Square', 'Panorama'],
        help: 'https://en.wikipedia.org/wiki/Aspect_ratio_(image)',
        sizes: [
          ['1:1 Square', 2000, 2000],
          ['4:5 Portrait', 1600, 2000],
          ['5:4 Landscape', 2000, 1600],
          ['3:4 Portrait', 1800, 2400],
          ['4:3 Landscape', 2400, 1800],
          ['2:3 Portrait', 2000, 3000],
          ['3:2 Landscape', 3000, 2000],
          ['16:9 Wide', 2560, 1440],
          ['9:16 Tall', 1440, 2560],
          ['21:9 Cinema', 2560, 1097],
          ['2:1 Banner', 2000, 1000],
          ['1:2 Tall Banner', 1000, 2000],
          ['3:1 Panorama', 3000, 1000],
        ],
      },
    ],
  },
];
