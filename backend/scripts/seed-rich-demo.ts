/**
 * Bổ sung dữ liệu demo phong phú cho `SEED_MODE=dev` (idempotent):
 * - 32 tài khoản persona Đà Nẵng (+ 3 DEV_USERS = 35 users) + đồ thị follow
 * - ~180 đánh giá (must_try / good / ok) trên các quán có ảnh thật
 * - ~48 bài viết cộng đồng kèm ảnh quán, thích, bình luận
 * - 8 bộ sưu tập Food Tour mẫu
 * - ~2.800 interaction_events chuẩn `EVENT_TO_KIND`
 */
import { EVENT_TO_KIND, INTERACTION_WEIGHTS } from "../src/lib/interaction-weights"
import { prisma } from "../src/lib/prisma"

export interface SeedPlaceBrief {
  id: string
  name: string
  category: string
  district: string | null
  image: string | null
  images?: string[]
}

const DEMO_NAMES = [
  "Minh Anh",
  "Gia Huy",
  "Thảo Vy",
  "Đức Thịnh",
  "Khánh Linh",
  "Hoàng Nam",
  "Phương Nhi",
  "Tuấn Kiệt",
  "Ngọc Hân",
  "Bảo Long",
  "Thanh Trúc",
  "Quốc Bảo",
  "Yến Nhi",
  "Anh Khoa",
  "Hà My",
  "Trung Hiếu",
  "Mai Phương",
  "Văn Tài",
  "Lan Anh",
  "Hữu Phước",
  "Kim Ngân",
  "Nhật Minh",
  "Tường Vy",
  "Công Thành",
  "Diễm My",
  "Hoàng Phúc",
  "Bích Ngọc",
  "Trọng Nghĩa",
  "Kiều Trang",
  "Đình Khang",
  "Thuỳ Dung",
  "Quang Vinh",
] as const

const DISTRICTS = [
  "Hải Châu",
  "An Hải",
  "Sơn Trà",
  "Thanh Khê",
  "Ngũ Hành Sơn",
  "Hòa Cường",
  "Liên Chiểu",
] as const

const REVIEW_TEMPLATES = [
  {
    tier: "must_try" as const,
    dishes: ["Món đặc trưng quán", "Trà đào cam sả"],
    content: "Không gian ấm cúng, đồ ăn lên nhanh và rất vừa miệng, đi nhóm rất hợp.",
  },
  {
    tier: "good" as const,
    dishes: ["Món bán chạy nhất"],
    content: "Giá hợp lý so với mặt bằng Đà Nẵng, nhân viên thân thiện, sẽ quay lại.",
  },
  {
    tier: "must_try" as const,
    dishes: ["Cà phê muối", "Bánh ngọt nhà làm"],
    content: "Ngồi làm việc hay tụ tập bạn bè đều ổn, góc chụp hình sáng đẹp.",
  },
  {
    tier: "ok" as const,
    dishes: ["Phần tiêu chuẩn"],
    content: "Hương vị ổn định, cuối tuần hơi đông nên đi sớm một chút.",
  },
] as const

const POST_CAPTIONS = [
  "Cuối tuần ghé thử quán này, không gian thoáng mà đồ ăn lên cực nhanh!",
  "Lưu ngay địa điểm này vào Food Tour Đà Nẵng nhé mọi người, đáng tiền lắm.",
  "Quán ruột mỗi lần chạy deadline ở khu trung tâm, wifi mạnh và nhạc nhẹ.",
  "Hôm nay đi cùng nhóm bạn 4 người, ai cũng chấm ưng ý.",
  "Mới phát hiện góc ăn uống siêu ổn áp tại Đà Nẵng, chia sẻ cho cả nhà cùng thử.",
] as const

const FOOD_TOUR_THEMES = [
  { title: "Food Tour Hải Châu Dưới 100k", cat: "street-food", district: "Hải Châu" },
  { title: "Cà Phê Ngồi Làm Việc Yên Tĩnh", cat: "cafe", district: "Hải Châu" },
  { title: "Hải Sản & Ăn Tối Ven Biển", cat: "restaurant", district: "An Hải" },
  { title: "Tụ Tập Chill Cuối Tuần", cat: "bar", district: "An Hải" },
  { title: "Tráng Miệng & Trà Sữa Đà Nẵng", cat: "dessert", district: "Thanh Khê" },
  { title: "Tiệm Bánh Ngon Buổi Sáng", cat: "bakery", district: "Hòa Cường" },
  { title: "Quán Ngon Khu Sinh Viên", cat: "restaurant", district: "Liên Chiểu" },
  { title: "Địa Điểm Giải Trí Cuối Tuần", cat: "entertainment", district: "Sơn Trà" },
] as const

function seededRng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = Math.trunc(s + 0x6d2b79f5)
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export async function seedRichDemoData(
  places: SeedPlaceBrief[],
  passwordHash: string,
  baseUserIds: string[],
): Promise<void> {
  const existingExtra = await prisma.user.count({
    where: { email: { startsWith: "persona01@" } },
  })
  if (existingExtra > 0) {
    console.info("[seed-rich] Đã có dữ liệu persona demo — bỏ qua bước sinh lặp.")
    return
  }

  const rng = seededRng(20261211)
  const personaIds: string[] = []

  // 1. Tạo 32 tài khoản persona
  for (let i = 0; i < DEMO_NAMES.length; i += 1) {
    const idx = i + 1
    const id = `00000000-0000-4000-8000-000000000${String(100 + idx)}`
    const handle = `danang_foodie_${String(idx).padStart(2, "0")}`
    const email = `persona${String(idx).padStart(2, "0")}@rendez.local`
    const district = DISTRICTS[i % DISTRICTS.length]!
    personaIds.push(id)

    await prisma.user.upsert({
      where: { id },
      update: {},
      create: {
        id,
        name: DEMO_NAMES[i]!,
        handle,
        email,
        emailVerified: true,
        role: "user",
        bio: `Thổ địa ẩm thực tại ${district}, Đà Nẵng.`,
        location: `${district}, Đà Nẵng`,
      },
    })
    await prisma.account.createMany({
      data: [
        {
          userId: id,
          accountId: id,
          providerId: "credential",
          password: passwordHash,
        },
      ],
      skipDuplicates: true,
    })
  }

  const allUserIds = [...baseUserIds, ...personaIds]

  // 2. Đồ thị follow (~180 edges)
  const followRows: { followerId: string; followingId: string }[] = []
  for (const followerId of allUserIds) {
    for (let k = 0; k < 5; k += 1) {
      const target = allUserIds[Math.floor(rng() * allUserIds.length)]!
      if (target !== followerId) {
        followRows.push({ followerId, followingId: target })
      }
    }
  }
  await prisma.follow.createMany({ data: followRows, skipDuplicates: true })

  // 3. Reviews (~180 reviews trên 90 quán có ảnh)
  const withImg = places.filter((p) => Boolean(p.image) || (p.images?.length ?? 0) > 0)
  const pool = withImg.length > 0 ? withImg : places
  const targetReviewPlaces = pool.slice(0, Math.min(90, pool.length))

  for (let i = 0; i < targetReviewPlaces.length; i += 1) {
    const place = targetReviewPlaces[i]!
    for (let j = 0; j < 2; j += 1) {
      const authorId = personaIds[(i * 2 + j) % personaIds.length]!
      const tpl = REVIEW_TEMPLATES[(i + j) % REVIEW_TEMPLATES.length]!
      await prisma.review.upsert({
        where: { placeId_authorId: { placeId: place.id, authorId } },
        update: {},
        create: {
          placeId: place.id,
          authorId,
          tier: tpl.tier,
          recommendedDishes: [...tpl.dishes],
          content: tpl.content,
          createdAt: new Date(Date.now() - Math.floor(rng() * 30 * 86_400_000)),
        },
      })
    }
  }

  // 4. Posts (~45 posts trên /social + comments + likes)
  const postPool = targetReviewPlaces.slice(0, Math.min(45, targetReviewPlaces.length))
  for (let i = 0; i < postPool.length; i += 1) {
    const place = postPool[i]!
    const authorId = personaIds[i % personaIds.length]!
    const caption = `${POST_CAPTIONS[i % POST_CAPTIONS.length]} (${place.name}${place.district ? ` · ${place.district}` : ""})`
    const createdAt = new Date(Date.now() - Math.floor(rng() * 21 * 86_400_000))
    const post = await prisma.post.create({
      data: {
        authorId,
        placeId: place.id,
        caption,
        createdAt,
      },
      select: { id: true },
    })

    const imgUrl = place.image ?? place.images?.[0]
    if (imgUrl && imgUrl.startsWith("http")) {
      await prisma.postImage.create({
        data: { postId: post.id, url: imgUrl, position: 0 },
      })
    }

    const likers = new Set<string>()
    for (let l = 0; l < 4; l += 1) {
      likers.add(allUserIds[Math.floor(rng() * allUserIds.length)]!)
    }
    await prisma.postLike.createMany({
      data: [...likers].map((userId) => ({ postId: post.id, userId })),
      skipDuplicates: true,
    })

    const commenterId = personaIds[(i + 5) % personaIds.length]!
    await prisma.comment.create({
      data: {
        postId: post.id,
        authorId: commenterId,
        body: "Nhìn hấp dẫn quá, cuối tuần rủ nhóm ghé thử mới được!",
      },
    })
  }

  // 5. 8 Food Tour Collections mẫu
  for (let i = 0; i < FOOD_TOUR_THEMES.length; i += 1) {
    const theme = FOOD_TOUR_THEMES[i]!
    const ownerId = allUserIds[i % allUserIds.length]!
    const matched = pool
      .filter((p) => p.category === theme.cat || p.district === theme.district)
      .slice(0, 6)
    if (matched.length === 0) continue

    const col = await prisma.collection.create({
      data: {
        ownerId,
        name: theme.title,
        description: `Tổng hợp ${matched.length} địa điểm nổi bật tại Đà Nẵng.`,
        isPrivate: false,
      },
      select: { id: true },
    })
    await prisma.collectionPlace.createMany({
      data: matched.map((p, pos) => ({
        collectionId: col.id,
        placeId: p.id,
        position: pos,
      })),
      skipDuplicates: true,
    })
  }

  // 6. ~2.800 interaction_events chuẩn EVENT_TO_KIND cho Gợi ý cho bạn & EASE^R
  const eventTypes = [
    "place_impression",
    "place_detail_view",
    "place_click",
    "place_save",
    "place_share",
    "review_created",
  ] as const

  const eventsData: {
    userId: string
    placeId: string
    eventType: string
    weight: number
    createdAt: Date
  }[] = []

  const eventPlacePool = pool.slice(0, Math.min(200, pool.length))
  for (const uid of allUserIds) {
    const count = 75 + Math.floor(rng() * 15) // ~80 events/user * 35 users ≈ 2.800 events
    for (let k = 0; k < count; k += 1) {
      const place = eventPlacePool[Math.floor(rng() * eventPlacePool.length)]!
      const roll = rng()
      let evType: (typeof eventTypes)[number] = "place_impression"
      if (roll > 0.92) evType = "review_created"
      else if (roll > 0.85) evType = "place_share"
      else if (roll > 0.74) evType = "place_save"
      else if (roll > 0.55) evType = "place_click"
      else if (roll > 0.35) evType = "place_detail_view"

      const kind = EVENT_TO_KIND[evType]!
      const weight = INTERACTION_WEIGHTS[kind]
      eventsData.push({
        userId: uid,
        placeId: place.id,
        eventType: evType,
        weight,
        createdAt: new Date(Date.now() - Math.floor(rng() * 45 * 86_400_000)),
      })
    }
  }

  for (let i = 0; i < eventsData.length; i += 500) {
    await prisma.interactionEvent.createMany({
      data: eventsData.slice(i, i + 500),
    })
  }

  console.info(
    `[seed-rich] Đã nạp ${personaIds.length} persona, ${targetReviewPlaces.length * 2} reviews, ${postPool.length} posts, ${FOOD_TOUR_THEMES.length} Food Tours và ${eventsData.length} interaction_events.`,
  )
}
