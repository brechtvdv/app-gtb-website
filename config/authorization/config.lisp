;;; Toegangsregels.
;;; Bezoekers mogen de publieke graph alleen LEZEN. Aanvragen staan in
;;; http://mu.semte.ch/graphs/private; die graph is hier bewust niet
;;; vermeld en is dus enkel bereikbaar voor de hoeve-service (sudo).

(in-package :client)
(setf *log-sparql-query-roundtrip* nil)
(setf *backend* "http://triplestore:8890/sparql")

(in-package :server)
(setf *log-incoming-requests-p* nil)

(in-package :type-cache)
(add-type-for-prefix "http://mu.semte.ch/sessions/" "http://mu.semte.ch/vocabularies/session/Session")

(in-package :acl)
(defparameter *access-specifications* nil)
(defparameter *graphs* nil)
(defparameter *rights* nil)

(define-prefixes
  :mu "http://mu.semte.ch/vocabularies/core/"
  :session "http://mu.semte.ch/vocabularies/session/"
  :ext "http://mu.semte.ch/vocabularies/ext/"
  :schema "http://schema.org/")

(define-graph public ("http://mu.semte.ch/graphs/public")
  ("schema:BlogPosting" -> _)
  ("schema:Product" -> _)
  ("ext:HistoryEvent" -> _)
  ("ext:Project" -> _)
  ("ext:Tip" -> _))

(supply-allowed-group "public")

(grant (read)
       :to-graph public
       :for-allowed-group "public")
