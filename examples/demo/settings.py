import os

port = os.getenv("PORT")
redis = os.environ.get("REDIS_ULR")
queue = os.environ["QUEUE_NAME"]

# os.getenv("COMMENT_ONLY")
example = 'os.getenv("TEXT_ONLY")'