# English Vocab Games · 单词游戏厅

[打开单词游戏厅](https://vocab-arcade-jade.vercel.app/)

四款适合手机和桌面的英语单词游戏，从大厅选择即可开始。

| 游戏 | 玩法 |
| --- | --- |
| 听音寻星 · Star Hunt | 听英文发音，选对应中文，点亮星座。 |
| 六角引力环 · Gravity Ring | 转动词环，让英文对准来词的中文含义。 |
| 光栅卡社 · Lenticular Club | 先认识词，再复习，拆包收藏主题词卡。 |
| 海岸拍立得 · Coast Instant | 听英文指令，在海滩拍照，把照片收进相册。 |

## 在本地运行

从仓库根目录运行 `python3 -m http.server 8000 --directory public`，然后打开 [http://localhost:8000/](http://localhost:8000/)。

四款游戏是静态网页，语音和图片随项目提供。Vercel 直接部署 `public/`。游戏进度和收藏保存在当前浏览器。

## 词汇和语音

- 《听音寻星》《六角引力环》使用 96 个来自 [Oxford 3000](https://www.oxfordlearnersdictionaries.com/wordlists/oxford3000-5000) 的 A1–B2 示例词汇，中文释义由本项目提供。
- 这两款游戏的单词发音由 [Piper 的美式英语 LJSpeech 模型](https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/ljspeech/medium/MODEL_CARD) 合成，该模型使用公有领域的 [LJ Speech 数据集](https://keithito.com/LJ-Speech-Dataset/)。
