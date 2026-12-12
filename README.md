# Our Atlas · 我们的地图

首页从两个人的足迹地图开始，统计旅行、城市和照片。一次多城旅行共用一本相册，点击城市可以直接翻到对应分组。地图下方可以按旅行翻手记，或在照片墙浏览所有照片。

日常页的约会按城市归档。同一城市下，每次约会都有独立的日期、照片和手记，也可以从足迹地图点进城市再翻看。跨年等跨日约会可记录开始和结束日期。

日常页还收着每日情话、约会转盘、愿望和纪念日。吃饭转盘内置 8 类共 86 道菜，可以先挑口味，从本轮候选里转，也能直接从整份菜单里抽。支持保存两个人自己的菜单。信箱支持两个人互写定时信，正文、照片和语音在收件人的开启时间到达后才可读取。

## 奔向你 · 双人像素闯关

在「日常」选择「奔向你」，也可直接打开 `/#today/duo`。六章都能直接选，每章三站。旅程从重庆出发，经贵阳、上海、吉隆坡、亚庇，最后回到重庆。游戏中的城市取景不会写入足迹或相册。

- 同屏双人共用电脑键盘。1P 用 A、D 移动，W 跳跃，S 下穿平台。2P 用 ←、→ 移动，↑ 跳跃，↓ 下穿平台。空中再跳一次是二段跳。H 查看过关提示，P 暂停或继续，R 两人一起重试当前站。
- 每站共同收集三颗心，解开机关，再到终点的信封下站稳。蓝钥匙由 1P 拾取，粉钥匙由 2P 拾取。两人能分头压住踏板、搭桥或一起给双心台蓄力。两人距离变远时画面会自动分开。
- 羽毛让两人本轮可以三段跳，磁铁吸引附近的爱心，护盾各保护一次。落下或碰到雨云会回到各自点亮的路灯，保留已经收集的物品。每站另有一件可选的纪念物。
- 通过一站后，浏览器在本地保存出发站、纪念物和用时。每章会记录最佳成绩。选关时可以从任意已解锁站点重新出发，换浏览器或清除站点数据会失去本机进度。
- 异地联机使用两个成员账号，各自打开游戏并选择「异地联机」。成员 A 选章和出发站，两边都能使用任一套按键控制自己的角色。等待对方时会保留当前页面上的进度。
- 云端通过登录校验后的 `/api/duo` 获取 Supabase Realtime 连接信息。服务端用密钥生成频道名，通过 Broadcast 同步临时游戏状态，无须额外数据库表。频道名用于配对，广播本身不启用私有频道授权，只发送游戏数据。开发模式用同一浏览器内的 BroadcastChannel 代替网络。先打开成员 A 页面，再另开标签页切为成员 B，保留 A 页面不刷新。
- 运行 `node --experimental-strip-types --test scripts/duo-test.mjs` 用双人按键重放验证 18 站全收集路线，并检查跳跃、机关、复活和会合条件。

## 本机预览

使用官方 Node.js 24 LTS 和 pnpm 11。首次启动执行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

打开终端给出的本机地址。开发服务器绑定回环接口，默认进入预览身份 A，点首页日期卡右上角的设置可切换到 B，体验收件人的视角。使用生产构建进行本机验收可以运行 `pnpm build`，然后执行 `OUR_ATLAS_LOCAL=1 pnpm start`。云端始终要求登录。

复制 `.env.example` 为 `.env.local`，按需录入起始城市、经纬度（纬度在前）、生日及纪念日。首页可设定另一方生日、下次见面和两人共用的日历时区。生日体验可从本机日期设置预览，正式信件依照数据库时间开启。

## 照片和数据

图库里可以直接添加照片，也可以通过 `uv run scripts/import-album.py /path/to/spec.json` 离线导入 HEIC、JPEG 等格式。私有导入清单示例为：

```json
{
  "title": "旅行相册",
  "description": "两个人的手记",
  "cover": "first-photo",
  "photos": [
    {
      "id": "first-photo",
      "path": "photo.heic",
      "title": "沿途风景",
      "group": "在路上"
    }
  ]
}
```

原图路径相对于清单文件。默认高清图、缩略图和展示清单存放在 `~/.local/share/our-atlas/album/`，SQLite 数据库存放在 `~/.local/share/our-page/`。网站展示图均重新编码。可用 `OUR_ATLAS_ALBUM_DIR` 和 `OUR_PAGE_DATA_DIR` 切换到独立的验收数据。

运行 `python3 scripts/local-backup.py create ~/our-atlas-backup.zip` 备份本机信件、留言、行程和相册。备份包含尚未开启的信件和附件，适合保存在自己的加密磁盘。运行 `python3 scripts/local-backup.py restore ~/our-atlas-backup.zip ~/our-atlas-restored` 恢复到新目录。用下面的命令打开恢复后的版本。

```sh
OUR_PAGE_DATA_DIR="$HOME/our-atlas-restored/data" \
OUR_ATLAS_ALBUM_DIR="$HOME/our-atlas-restored/album" pnpm dev
```

该工具使用 SQLite 一致快照，创建和恢复都要求目标尚未存在。个人日期等环境配置另行保存在私有位置。

## Vercel 和 Supabase

1. 在专用 Supabase 项目执行 `supabase/setup.sql`。使用 Auth 创建两个已确认的邮箱密码账号，关闭公开注册。记录两个不同的用户 UUID。
2. 创建 private Storage bucket `our-atlas-album`，或通过 `OUR_ATLAS_ALBUM_BUCKET` 指定名称。仅服务端读取文件，bucket 无需给 anon 或 authenticated 配置直接读取规则。
3. 在 Vercel 导入 Git 仓库，选择 Next.js 和 Node.js 24。设置示例文件所列的 Supabase URL、密钥与两个成员 UUID。将个人资料和日期作为服务端环境变量配置，使用独立的数据服务做预览。
4. 空相册支持直接上传。迁移已导入的首站相册时，将展示用的 `manifest.json` 与被引用的 JPEG（含缩略图）导入私有 bucket 根目录，保留文件名。导入清单和原图路径留在本机。
5. 在线地图可选。使用 Google Cloud 启用带结算的 Maps JavaScript API；给浏览器密钥限制允许域名及 API，设置配额和预算提醒，再设置 `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` 并构建。空密钥使用本地世界底图，Google 导航链接仍可打开。
6. 部署后分别用两个账号验证相册、行程和信件开启时间。绑定自定义域名后把域名加入 Google Maps 允许列表。

自然地理底图来自公共领域的 [Natural Earth](https://www.naturalearthdata.com/)。内置配乐由 Web Audio 在设备上合成。

## 校验

```sh
pnpm check
pnpm build
```
