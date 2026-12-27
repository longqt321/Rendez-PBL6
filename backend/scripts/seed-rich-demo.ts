import { NotificationType } from "../generated/prisma/enums"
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

function demoImageUrl(raw: string | null | undefined): string | null {
  if (!raw) return null
  if (/^https?:\/\//i.test(raw)) return raw
  return raw.startsWith("/") ? raw : `/${raw}`
}

function demoPersonaId(idx: number): string {
  return `00000000-0000-4000-8000-000000000${String(100 + idx)}`
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

async function enrichDemoSocial(
  places: SeedPlaceBrief[],
  personaIds: string[],
  allUserIds: string[],
): Promise<void> {
  const rng = seededRng(20261212)
  const imageByPlace = new Map(
    places.map((place) => [place.id, demoImageUrl(place.image ?? place.images?.[0])]),
  )
  const pool = places.filter((place) => Boolean(place.image) || (place.images?.length ?? 0) > 0)
  const imagePool = pool.length > 0 ? pool : places

  const personas = await prisma.user.findMany({
    where: { id: { in: personaIds } },
    select: { id: true, name: true, handle: true, avatarUrl: true, coverUrl: true },
    orderBy: { id: "asc" },
  })
  for (const [i, u] of personas.entries()) {
    const avatar = demoImageUrl(
      imagePool[(i * 17) % imagePool.length]?.image ??
        imagePool[(i * 17) % imagePool.length]?.images?.[0],
    )
    const cover = demoImageUrl(
      imagePool[(i * 31 + 5) % imagePool.length]?.image ??
        imagePool[(i * 31 + 5) % imagePool.length]?.images?.[0],
    )
    if ((avatar && !u.avatarUrl) || (cover && !u.coverUrl)) {
      await prisma.user.update({
        where: { id: u.id },
        data: {
          ...(avatar && !u.avatarUrl ? { avatarUrl: avatar } : {}),
          ...(cover && !u.coverUrl ? { coverUrl: cover } : {}),
        },
      })
    }
  }

  const posts = await prisma.post.findMany({
    where: { authorId: { in: allUserIds } },
    select: {
      id: true,
      placeId: true,
      authorId: true,
      caption: true,
      images: { select: { id: true } },
    },
    take: 200,
  })
  for (const post of posts) {
    const img = post.placeId ? imageByPlace.get(post.placeId) : null
    if (img && post.images.length === 0) {
      await prisma.postImage.create({ data: { postId: post.id, url: img, position: 0 } })
    }
    const savers = new Set<string>()
    for (let l = 0; l < 2; l += 1) {
      const uid = allUserIds[Math.floor(rng() * allUserIds.length)]!
      if (uid !== post.authorId) savers.add(uid)
    }
    await prisma.postSave.createMany({
      data: [...savers].map((userId) => ({ postId: post.id, userId })),
      skipDuplicates: true,
    })
  }

  const comments = await prisma.comment.findMany({
    where: { postId: { in: posts.map((post) => post.id) } },
    select: { id: true, authorId: true },
    take: 300,
  })
  const commentLikes: { commentId: string; userId: string }[] = []
  for (const comment of comments) {
    const liker = personaIds[Math.floor(rng() * personaIds.length)]!
    if (liker !== comment.authorId) commentLikes.push({ commentId: comment.id, userId: liker })
  }
  if (commentLikes.length > 0) {
    await prisma.commentLike.createMany({ data: commentLikes, skipDuplicates: true })
  }

  const collections = await prisma.collection.findMany({
    where: { ownerId: { in: allUserIds } },
    select: { id: true, ownerId: true },
    take: 50,
  })
  const collectionLikes: { collectionId: string; userId: string }[] = []
  for (const col of collections) {
    for (let l = 0; l < 2; l += 1) {
      const uid = allUserIds[Math.floor(rng() * allUserIds.length)]!
      if (uid !== col.ownerId) collectionLikes.push({ collectionId: col.id, userId: uid })
    }
  }
  if (collectionLikes.length > 0) {
    await prisma.collectionLike.createMany({ data: collectionLikes, skipDuplicates: true })
  }

  const userOptions = await prisma.user.findMany({
    where: { id: { in: allUserIds } },
    select: { id: true, name: true, handle: true },
  })
  for (const [i, uid] of personaIds.entries()) {
    const existing = await prisma.notification.count({ where: { userId: uid } })
    if (existing > 0) continue
    const actor = userOptions[(i + 3) % userOptions.length]!
    const post = posts[i % Math.max(1, posts.length)]
    const rows = [
      {
        userId: uid,
        type: NotificationType.follow,
        payload: {
          actorId: actor.id,
          actorName: actor.name,
          actorInitials: initials(actor.name),
          actorHandle: actor.handle,
        },
        createdAt: new Date(Date.now() - (i + 1) * 3_600_000),
      },
      {
        userId: uid,
        type: NotificationType.like,
        payload: {
          actorId: actor.id,
          actorName: actor.name,
          actorInitials: initials(actor.name),
          actorHandle: actor.handle,
          ...(post ? { postId: post.id, excerpt: post.caption.slice(0, 80) } : {}),
        },
        createdAt: new Date(Date.now() - (i + 1) * 1_800_000),
      },
    ]
    await prisma.notification.createMany({ data: rows })
  }

  const demoRoom = await prisma.room.findUnique({ where: { code: "RNDZ26" } })
  if (!demoRoom && personaIds.length >= 3) {
    await prisma.room.create({
      data: {
        code: "RNDZ26",
        name: "Tối nay ăn gì ở Hải Châu?",
        ownerId: personaIds[0]!,
        members: {
          create: personaIds.slice(0, 3).map((uid) => {
            const user = userOptions.find((u) => u.id === uid)
            return {
              userId: uid,
              displayName: user?.name ?? "Thành viên demo",
              isGuest: false,
            }
          }),
        },
      },
    })
  }
}

export async function seedRichDemoData(
  places: SeedPlaceBrief[],
  passwordHash: string,
  baseUserIds: string[],
): Promise<void> {
  const pool = (() => {
    const withImg = places.filter((p) => Boolean(p.image) || (p.images?.length ?? 0) > 0)
    return withImg.length > 0 ? withImg : places
  })()
  const seededPersonaIds = DEMO_NAMES.map((_, i) => demoPersonaId(i + 1))
  const existingExtra = await prisma.user.count({
    where: { email: { startsWith: "persona01@" } },
  })
  if (existingExtra > 0) {
    await enrichDemoSocial(places, seededPersonaIds, [...baseUserIds, ...seededPersonaIds])
    console.info("[seed-rich] Đã có dữ liệu persona demo — bổ sung ảnh/tương tác còn thiếu.")
    return
  }

  const rng = seededRng(20261211)
  const personaIds: string[] = []

  for (let i = 0; i < DEMO_NAMES.length; i += 1) {
    const idx = i + 1
    const id = demoPersonaId(idx)
    const handle = `${DEMO_NAMES[i]!.normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")}_dn`
    const email = `persona${String(idx).padStart(2, "0")}@rendez.local`
    const district = DISTRICTS[i % DISTRICTS.length]!
    const avatar = demoImageUrl(
      pool[(i * 17) % pool.length]?.image ?? pool[(i * 17) % pool.length]?.images?.[0],
    )
    const cover = demoImageUrl(
      pool[(i * 31 + 5) % pool.length]?.image ?? pool[(i * 31 + 5) % pool.length]?.images?.[0],
    )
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
        ...(avatar ? { avatarUrl: avatar } : {}),
        ...(cover ? { coverUrl: cover } : {}),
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

    const imgUrl = demoImageUrl(place.image ?? place.images?.[0])
    if (imgUrl) {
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

  type DemoEventType =
    | "place_impression"
    | "place_detail_view"
    | "place_click"
    | "place_save"
    | "place_share"
    | "review_created"

  const eventsData: {
    userId: string
    placeId: string
    eventType: string
    weight: number
    createdAt: Date
  }[] = []

  const eventPlacePool = pool.slice(0, Math.min(200, pool.length))
  for (const uid of allUserIds) {
    const count = 75 + Math.floor(rng() * 15)
    for (let k = 0; k < count; k += 1) {
      const place = eventPlacePool[Math.floor(rng() * eventPlacePool.length)]!
      const roll = rng()
      let evType: DemoEventType = "place_impression"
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

  await enrichDemoSocial(places, personaIds, allUserIds)

  console.info(
    `[seed-rich] Đã nạp ${personaIds.length} persona, ${targetReviewPlaces.length * 2} reviews, ${postPool.length} posts, ${FOOD_TOUR_THEMES.length} Food Tours, phòng RNDZ26 và ${eventsData.length} interaction_events.`,
  )
}
