defmodule Dispatcher do
  use Matcher

  define_accept_types [
    json: [ "application/json", "application/vnd.api+json" ]
  ]

  @json %{ layer: :services, accept: %{ json: true } }

  define_layers [ :services, :not_found ]

  # Inhoud (alleen lezen) via mu-cl-resources
  get "/news-items/*path", @json do
    Proxy.forward conn, path, "http://resource/news-items/"
  end

  get "/history-events/*path", @json do
    Proxy.forward conn, path, "http://resource/history-events/"
  end

  get "/products/*path", @json do
    Proxy.forward conn, path, "http://resource/products/"
  end

  get "/projects/*path", @json do
    Proxy.forward conn, path, "http://resource/projects/"
  end

  get "/tips/*path", @json do
    Proxy.forward conn, path, "http://resource/tips/"
  end

  # Kalender en aanvragen via de eigen hoeve-service
  get "/bezet/*path", @json do
    Proxy.forward conn, path, "http://hoeve/bezet/"
  end

  post "/aanvragen/*path", @json do
    Proxy.forward conn, path, "http://hoeve/aanvragen/"
  end

  match "/*_", %{ layer: :not_found } do
    send_resp( conn, 404, "{\"errors\":[{\"title\":\"Niet gevonden\"}]}" )
  end
end
